class AuthHandler {
    constructor() {
        this.currentUser = null;
        this.setupEventListeners();
        this.checkAuthStatus();
    }

    setupEventListeners() {
        // Auth modal
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
        document.querySelector('.support-icon').addEventListener('click', () => this.showSupport());

        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // Auth forms
        document.getElementById('loginBtn').addEventListener('click', () => this.login());
        document.getElementById('signupBtn').addEventListener('click', () => this.signup());

        // Enter key support
        document.getElementById('loginPassword').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.login();
        });
        document.getElementById('confirmPassword').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.signup();
        });
    }

    checkAuthStatus() {
        const savedUser = localStorage.getItem('aviatorUser');
        if (savedUser) {
            this.currentUser = JSON.parse(savedUser);
            this.showGameInterface();
        } else {
            this.showAuthModal();
        }
    }

    showAuthModal() {
        document.getElementById('authModal').style.display = 'block';
    }

    hideAuthModal() {
        document.getElementById('authModal').style.display = 'none';
    }

    switchTab(tab) {
        // Update active tab button
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });

        // Update active tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === tab + 'Tab');
        });

        // Clear inputs
        document.querySelectorAll('.auth-input').forEach(input => input.value = '');
    }

    validatePhone(phone) {
        return /^2547\d{8}$/.test(phone);
    }

    validatePassword(password) {
        return password.length >= 6;
    }

    async login() {
        const phone = document.getElementById('loginPhone').value;
        const password = document.getElementById('loginPassword').value;

        if (!this.validatePhone(phone)) {
            alert('Please enter a valid Kenyan phone number (2547XXXXXXXX)');
            return;
        }

        if (!this.validatePassword(password)) {
            alert('Please enter your password');
            return;
        }

        // Simulate API call
        try {
            const users = JSON.parse(localStorage.getItem('aviatorUsers') || '{}');
            const user = users[phone];

            if (!user || user.password !== password) {
                alert('Invalid phone number or password');
                return;
            }

            this.currentUser = { phone, balance: user.balance || 0 };
            localStorage.setItem('aviatorUser', JSON.stringify(this.currentUser));
            
            this.hideAuthModal();
            this.showGameInterface();
            alert('Login successful!');

        } catch (error) {
            alert('Login failed. Please try again.');
        }
    }

    async signup() {
        const phone = document.getElementById('signupPhone').value;
        const password = document.getElementById('signupPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (!this.validatePhone(phone)) {
            alert('Please enter a valid Kenyan phone number (2547XXXXXXXX)');
            return;
        }

        if (!this.validatePassword(password)) {
            alert('Password must be at least 6 characters long');
            return;
        }

        if (password !== confirmPassword) {
            alert('Passwords do not match');
            return;
        }

        // Simulate API call
        try {
            const users = JSON.parse(localStorage.getItem('aviatorUsers') || '{}');
            
            if (users[phone]) {
                alert('Phone number already registered');
                return;
            }

            users[phone] = { phone, password, balance: 0 };
            localStorage.setItem('aviatorUsers', JSON.stringify(users));

            this.currentUser = { phone, balance: 0 };
            localStorage.setItem('aviatorUser', JSON.stringify(this.currentUser));
            
            this.hideAuthModal();
            this.showGameInterface();
            alert('Account created successfully!');

        } catch (error) {
            alert('Signup failed. Please try again.');
        }
    }

    logout() {
        this.currentUser = null;
        localStorage.removeItem('aviatorUser');
        this.showAuthModal();
        this.hideGameInterface();
    }

    showGameInterface() {
        document.getElementById('userPhone').textContent = this.currentUser.phone;
        this.updateBalanceDisplay();
        document.querySelector('.header').style.display = 'block';
        document.querySelector('.game-container').style.display = 'block';
    }

    hideGameInterface() {
        document.querySelector('.header').style.display = 'none';
        document.querySelector('.game-container').style.display = 'none';
    }

    updateBalanceDisplay() {
        if (this.currentUser) {
            document.getElementById('balance').textContent = `${this.currentUser.balance.toFixed(2)} KES`;
        }
    }

    updateBalance(amount) {
        if (this.currentUser) {
            this.currentUser.balance += amount;
            localStorage.setItem('aviatorUser', JSON.stringify(this.currentUser));
            
            // Update user in users database
            const users = JSON.parse(localStorage.getItem('aviatorUsers') || '{}');
            if (users[this.currentUser.phone]) {
                users[this.currentUser.phone].balance = this.currentUser.balance;
                localStorage.setItem('aviatorUsers', JSON.stringify(users));
            }
            
            this.updateBalanceDisplay();
        }
    }

    showSupport() {
        alert('Customer Support\nPhone: +254 700 000 000\nEmail: support@aviatorgame.com\nAvailable 24/7');
    }
}

// Initialize auth when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.authHandler = new AuthHandler();
});