from datetime import date

from django.conf import settings
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient, APITestCase

from .models import CashOnBank, CashReturn, Consignee, Expense, Liquidation, RevenueRecipient, Transaction

YEAR = '2026-2027'
DAY = date(2026, 6, 10)

RECORD_PATHS = [
    'consignees', 'transactions', 'expenses', 'revenue-recipients',
    'liquidations', 'cash-on-bank', 'cash-return',
]
READ_PATHS = [f'/api/{path}/' for path in RECORD_PATHS] + [
    '/api/dashboard/',
    '/api/transactions/summary/',
    '/api/transactions/ledger-summary/',
    '/api/expenses/expense-summary/',
]


def make_records(user):
    Consignee.objects.create(user=user, vendor_name='Vendor', contact_person='A', date_registered=DAY)
    Transaction.objects.create(user=user, student_name='Vendor', amount=100, status='paid', date=DAY)
    Expense.objects.create(user=user, name='Rice', amount=40, date=DAY)
    RevenueRecipient.objects.create(user=user, name='Clinic', percentage=20)
    Liquidation.objects.create(user=user, month='2026-06')
    CashOnBank.objects.create(user=user, amount=10, date=DAY)
    CashReturn.objects.create(user=user, amount=5, date=DAY)


def signed_in(user):
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f'Token {Token.objects.get_or_create(user=user)[0].key}')
    return client


class PublicViewTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user('treasurer', settings.PUBLIC_RECORDS_EMAIL, 'test-pass-1')
        self.other = User.objects.create_user('other', 'other@example.com', 'test-pass-2')
        make_records(self.owner)

    def test_visitors_see_what_the_treasurer_sees(self):
        owner_client = signed_in(self.owner)
        for path in READ_PATHS:
            with self.subTest(path=path):
                public = self.client.get(path, {'school_year': YEAR})
                self.assertEqual(public.status_code, 200)
                self.assertEqual(public.json(), owner_client.get(path, {'school_year': YEAR}).json())
        self.assertEqual(self.client.get('/api/dashboard/').json()['total_collections'], 100)

    def test_visitors_cannot_change_anything(self):
        for path in RECORD_PATHS:
            row = self.client.get(f'/api/{path}/').json()['results'][0]
            url = f"/api/{path}/{row['id']}/"
            for method, target in [('post', f'/api/{path}/'), ('put', url), ('patch', url), ('delete', url)]:
                with self.subTest(method=method, url=target):
                    self.assertEqual(getattr(self.client, method)(target, row, format='json').status_code, 401)
            self.assertEqual(self.client.get(url).json(), row)

        ids = {'ids': [Transaction.objects.get().id]}
        for path in ['transactions/bulk-paid', 'transactions/bulk-delete', 'auth/profile', 'auth/change-password']:
            self.assertEqual(self.client.post(f'/api/{path}/', ids, format='json').status_code, 401)
        self.assertEqual(self.client.get('/api/auth/profile/').status_code, 401)
        self.assertEqual(Transaction.objects.count(), 1)

    def test_other_accounts_cannot_reach_the_treasurers_records(self):
        client = signed_in(self.other)
        recipient = RevenueRecipient.objects.get()
        for query in ['', f'?user_id={self.owner.id}']:
            self.assertEqual(client.get(f'/api/revenue-recipients/{query}').json()['count'], 0)
            url = f'/api/revenue-recipients/{recipient.id}/{query}'
            self.assertEqual(client.patch(url, {'name': 'X'}).status_code, 404)
            self.assertEqual(client.delete(url).status_code, 404)

        # Nor show their own records to visitors
        make_records(self.other)
        for path in RECORD_PATHS:
            self.assertEqual(self.client.get(f'/api/{path}/').json()['count'], 1)

        # Nor hand their own records over to the treasurer
        own = Expense.objects.create(user=self.other, name='Fake', amount=1, date=DAY)
        client.patch(f'/api/expenses/{own.id}/', {'user': self.owner.id})
        own.refresh_from_db()
        self.assertEqual(own.user, self.other)

    def test_unowned_records_stay_hidden_without_a_treasurer(self):
        Expense.objects.create(user=None, name='Unowned', amount=1, date=DAY)
        self.owner.delete()
        for path in READ_PATHS:
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)


class SignedInTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user('treasurer', settings.PUBLIC_RECORDS_EMAIL, 'test-pass-1')
        self.client = signed_in(self.owner)

    def test_treasurer_can_add_edit_and_delete(self):
        day = DAY.isoformat()
        rows = {
            'consignees': {'vendor_name': 'V', 'contact_person': 'C', 'date_registered': day},
            'transactions': {'student_name': 'V', 'amount': 10, 'date': day},
            'expenses': {'name': 'Rice', 'amount': 10, 'date': day},
            'revenue-recipients': {'name': 'Clinic', 'percentage': 5},
            'liquidations': {'school_year': YEAR, 'month': '2026-07'},
            'cash-on-bank': {'type': 'Canteen', 'amount': 10, 'date': day},
            'cash-return': {'type': 'Coconut', 'amount': 10, 'date': day},
        }
        for path, data in rows.items():
            with self.subTest(path=path):
                created = self.client.post(f'/api/{path}/', data, format='json')
                self.assertEqual(created.status_code, 201, created.content)
                self.assertEqual(created.json()['user'], self.owner.id)
                url = f"/api/{path}/{created.json()['id']}/"
                self.assertEqual(self.client.patch(url, data, format='json').status_code, 200)
                self.assertEqual(self.client.delete(url).status_code, 204)

    def test_changing_the_password_signs_out_other_devices(self):
        other_device = signed_in(self.owner)
        response = self.client.post(
            '/api/auth/change-password/', {'new_password': 'new-pass-3', 'confirm_password': 'new-pass-3'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(other_device.get('/api/auth/profile/').status_code, 401)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {response.json()['token']}")
        self.assertEqual(self.client.get('/api/auth/profile/').status_code, 200)


class DuplicateMonthTests(APITestCase):
    def test_duplicate_liquidation_month_is_refused(self):
        client = signed_in(User.objects.create_user('treasurer', settings.PUBLIC_RECORDS_EMAIL, 'test-pass-1'))
        data = {'school_year': YEAR, 'month': '2026-07'}
        self.assertEqual(client.post('/api/liquidations/', data).status_code, 201)
        self.assertEqual(client.post('/api/liquidations/', data).status_code, 400)


class AwakeTests(APITestCase):
    def test_waking_the_server_leads_back_to_the_website(self):
        response = APIClient().get('/api/awake/?next=https://example.com')
        self.assertRedirects(response, settings.SITE_URL, fetch_redirect_response=False)
