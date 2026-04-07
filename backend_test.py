#!/usr/bin/env python3
"""
ForgeJournal Backend API Testing Suite
Tests all backend endpoints for the trading journal application
"""

import requests
import sys
import json
from datetime import datetime, timedelta
from typing import Optional, Dict, Any

class ForgeJournalAPITester:
    def __init__(self, base_url: str = "https://journal-forge-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({'Content-Type': 'application/json'})
        self.tests_run = 0
        self.tests_passed = 0
        self.user_token = None
        self.admin_token = None
        self.test_trade_id = None
        
    def log(self, message: str, success: bool = True):
        """Log test results"""
        symbol = "✅" if success else "❌"
        print(f"{symbol} {message}")
        
    def run_test(self, name: str, method: str, endpoint: str, expected_status: int, 
                 data: Optional[Dict] = None, headers: Optional[Dict] = None,
                 cookies: Optional[Dict] = None) -> tuple[bool, Dict]:
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = self.session.headers.copy()
        if headers:
            test_headers.update(headers)
            
        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   {method} {url}")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers, cookies=cookies)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'PUT':
                response = self.session.put(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=test_headers, cookies=cookies)
            else:
                raise ValueError(f"Unsupported method: {method}")
                
            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"Status: {response.status_code}")
            else:
                self.log(f"Expected {expected_status}, got {response.status_code}", False)
                if response.text:
                    print(f"   Response: {response.text[:200]}")
                    
            try:
                response_data = response.json() if response.text else {}
            except:
                response_data = {"raw_response": response.text}
                
            return success, response_data
            
        except Exception as e:
            self.log(f"Error: {str(e)}", False)
            return False, {"error": str(e)}

    def test_health_check(self):
        """Test basic health endpoints"""
        print("\n" + "="*50)
        print("TESTING: Health & Basic Endpoints")
        print("="*50)
        
        self.run_test("API Root", "GET", "", 200)
        self.run_test("Health Check", "GET", "health", 200)
        self.run_test("Pip Values", "GET", "pip-values", 200)

    def test_admin_login(self):
        """Test admin login"""
        print("\n" + "="*50)
        print("TESTING: Admin Authentication")
        print("="*50)
        
        admin_data = {
            "email": "admin@forgejournal.com",
            "password": "ForgeAdmin123!"
        }
        
        success, response = self.run_test(
            "Admin Login", "POST", "auth/login", 200, admin_data
        )
        
        if success and "id" in response:
            self.admin_token = response.get("id")  # Store admin ID for reference
            print(f"   Admin ID: {self.admin_token}")
            return True
        return False

    def test_user_registration(self):
        """Test user registration"""
        print("\n" + "="*50)
        print("TESTING: User Registration")
        print("="*50)
        
        timestamp = datetime.now().strftime("%H%M%S")
        user_data = {
            "email": f"testuser_{timestamp}@example.com",
            "password": "TestPass123!",
            "name": f"Test User {timestamp}"
        }
        
        success, response = self.run_test(
            "User Registration", "POST", "auth/register", 200, user_data
        )
        
        if success and "id" in response:
            self.user_token = response.get("id")
            print(f"   User ID: {self.user_token}")
            print(f"   Email: {user_data['email']}")
            return True
        return False

    def test_user_login(self):
        """Test user login with registered user"""
        print("\n" + "="*50)
        print("TESTING: User Login")
        print("="*50)
        
        # Try to login with the registered user
        timestamp = datetime.now().strftime("%H%M%S")
        login_data = {
            "email": f"testuser_{timestamp}@example.com",
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "User Login", "POST", "auth/login", 200, login_data
        )
        
        return success

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n" + "="*50)
        print("TESTING: Auth Endpoints")
        print("="*50)
        
        # Test /me endpoint (should work with cookies from login)
        self.run_test("Get Current User", "GET", "auth/me", 200)
        
        # Test refresh token
        self.run_test("Refresh Token", "POST", "auth/refresh", 200)

    def test_settings_endpoints(self):
        """Test settings endpoints"""
        print("\n" + "="*50)
        print("TESTING: Settings Endpoints")
        print("="*50)
        
        # Get default settings
        success, settings = self.run_test("Get Settings", "GET", "settings", 200)
        
        if success:
            # Update settings
            updated_settings = {
                "starting_capital": 15000,
                "current_balance": 15000,
                "broker_name": "Test Broker",
                "account_type": "Live",
                "default_risk_percent": 2.0
            }
            
            self.run_test("Update Settings", "PUT", "settings", 200, updated_settings)

    def test_trade_endpoints(self):
        """Test trade CRUD operations"""
        print("\n" + "="*50)
        print("TESTING: Trade Endpoints")
        print("="*50)
        
        # Create a test trade
        trade_data = {
            "date_entry": "2024-01-15T10:30:00",
            "date_exit": "2024-01-15T14:45:00",
            "session": "London",
            "instrument": "EUR/USD",
            "asset_class": "Forex",
            "direction": "Long",
            "lot_size": 1.0,
            "entry_price": 1.0850,
            "exit_price": 1.0920,
            "stop_loss": 1.0800,
            "take_profits": [1.0900, 1.0950],
            "commission": 7.0,
            "trade_type": "Swing",
            "strategy_tags": ["SMC Break of Structure"],
            "setup_type": "Breakout",
            "timeframe": "H1",
            "result": "Win",
            "quality_rating": 8,
            "followed_plan": "Yes",
            "pre_emotion": "Confident",
            "post_emotion": "Satisfied",
            "physical_state": "Alert",
            "mindset_score": 8,
            "mistakes": [],
            "pre_trade_notes": "Clean breakout setup",
            "in_trade_notes": "Price moved as expected",
            "post_trade_notes": "Good execution"
        }
        
        success, response = self.run_test(
            "Create Trade", "POST", "trades", 200, trade_data
        )
        
        if success and "id" in response:
            self.test_trade_id = response["id"]
            print(f"   Trade ID: {self.test_trade_id}")
            
            # Test get single trade
            self.run_test(
                "Get Trade by ID", "GET", f"trades/{self.test_trade_id}", 200
            )
            
            # Test update trade
            update_data = {
                "post_trade_notes": "Updated notes - excellent trade execution"
            }
            self.run_test(
                "Update Trade", "PUT", f"trades/{self.test_trade_id}", 200, update_data
            )
            
            # Test archive trade
            self.run_test(
                "Archive Trade", "PUT", f"trades/{self.test_trade_id}/archive", 200
            )
        
        # Test list trades
        self.run_test("List Trades", "GET", "trades", 200)
        
        # Test list trades with filters
        self.run_test("List Trades (Filtered)", "GET", "trades?instrument=EUR/USD&result=Win", 200)
        
        # Test list archived trades
        self.run_test("List Archived Trades", "GET", "trades?archived=true", 200)

    def test_analytics_endpoints(self):
        """Test analytics endpoints"""
        print("\n" + "="*50)
        print("TESTING: Analytics Endpoints")
        print("="*50)
        
        # Test summary analytics
        self.run_test("Analytics Summary (All)", "GET", "analytics/summary", 200)
        self.run_test("Analytics Summary (Month)", "GET", "analytics/summary?period=month", 200)
        self.run_test("Analytics Summary (Custom)", "GET", "analytics/summary?period=custom&start_date=2024-01-01&end_date=2024-01-31", 200)
        
        # Test daily P&L
        self.run_test("Daily P&L", "GET", "analytics/daily-pnl?days=30", 200)
        
        # Test instrument analytics
        self.run_test("Instrument Analytics", "GET", "analytics/instruments", 200)
        
        # Test strategy analytics
        self.run_test("Strategy Analytics", "GET", "analytics/strategies", 200)
        
        # Test psychology analytics
        self.run_test("Psychology Analytics", "GET", "analytics/psychology", 200)

    def test_export_endpoints(self):
        """Test export endpoints"""
        print("\n" + "="*50)
        print("TESTING: Export Endpoints")
        print("="*50)
        
        # Test CSV export
        success, response = self.run_test("CSV Export", "GET", "export/csv", 200)
        if success:
            print("   CSV export successful")
            
        # Test PDF export
        success, response = self.run_test("PDF Export", "GET", "export/pdf", 200)
        if success:
            print("   PDF export successful")

    def test_error_handling(self):
        """Test error handling"""
        print("\n" + "="*50)
        print("TESTING: Error Handling")
        print("="*50)
        
        # Test invalid login
        invalid_login = {
            "email": "nonexistent@example.com",
            "password": "wrongpassword"
        }
        self.run_test("Invalid Login", "POST", "auth/login", 401, invalid_login)
        
        # Test duplicate registration
        duplicate_user = {
            "email": "admin@forgejournal.com",  # Admin email already exists
            "password": "TestPass123!",
            "name": "Duplicate User"
        }
        self.run_test("Duplicate Registration", "POST", "auth/register", 400, duplicate_user)
        
        # Test invalid trade ID
        self.run_test("Invalid Trade ID", "GET", "trades/invalid-id", 404)
        
        # Test unauthorized access (without login)
        temp_session = requests.Session()
        temp_session.headers.update({'Content-Type': 'application/json'})
        url = f"{self.base_url}/api/trades"
        response = temp_session.get(url)
        success = response.status_code == 401
        if success:
            self.tests_passed += 1
            self.log("Unauthorized Access Protection")
        else:
            self.log(f"Expected 401, got {response.status_code}", False)
        self.tests_run += 1

    def test_brute_force_protection(self):
        """Test brute force protection"""
        print("\n" + "="*50)
        print("TESTING: Brute Force Protection")
        print("="*50)
        
        # Try multiple failed logins
        invalid_login = {
            "email": "bruteforce@test.com",
            "password": "wrongpassword"
        }
        
        print("   Attempting 6 failed logins to trigger brute force protection...")
        for i in range(6):
            success, response = self.run_test(
                f"Failed Login Attempt {i+1}", "POST", "auth/login", 
                429 if i >= 5 else 401, invalid_login
            )
            if i >= 5 and success:
                print("   Brute force protection activated successfully")
                break

    def run_all_tests(self):
        """Run all tests"""
        print("🚀 Starting ForgeJournal Backend API Tests")
        print(f"🌐 Base URL: {self.base_url}")
        print(f"⏰ Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
        try:
            # Basic health checks
            self.test_health_check()
            
            # Authentication tests
            self.test_admin_login()
            self.test_user_registration()
            self.test_user_login()
            self.test_auth_endpoints()
            
            # Feature tests (require authentication)
            self.test_settings_endpoints()
            self.test_trade_endpoints()
            self.test_analytics_endpoints()
            self.test_export_endpoints()
            
            # Test logout after all protected endpoints
            self.run_test("Logout", "POST", "auth/logout", 200)
            
            # Error handling tests
            self.test_error_handling()
            self.test_brute_force_protection()
            
        except KeyboardInterrupt:
            print("\n⚠️  Tests interrupted by user")
        except Exception as e:
            print(f"\n💥 Unexpected error: {str(e)}")
        
        # Print final results
        print("\n" + "="*60)
        print("📊 FINAL TEST RESULTS")
        print("="*60)
        print(f"✅ Tests Passed: {self.tests_passed}")
        print(f"❌ Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"📈 Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        print(f"⏱️  Completed at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test runner"""
    tester = ForgeJournalAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())