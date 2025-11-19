class AviatorGame {
    constructor() {
        this.plane = document.getElementById('plane');
        this.crashPoint = document.getElementById('crashPoint');
        this.currentMultiplier = document.querySelector('.current-multiplier');
        
        this.gameState = 'waiting'; // waiting, flying, crashed
        this.multiplier = 1.0;
        this.crashMultiplier = 0;
        this.planePosition = 50;
        this.maxPosition = document.querySelector('.game-area').offsetWidth - 100;
        this.betAmount = 0;
        
        this.setupEventListeners();
        this.resetGame();
    }

    setupEventListeners() {
        document.getElementById('placeBet').addEventListener('click', () => this.placeBet());
        
        // Quick bet buttons
        document.querySelectorAll('.quick-bet').forEach(button => {
            button.addEventListener('click', (e) => {
                const amount = e.target.getAttribute('data-amount');
                document.getElementById('betAmount').value = amount;
            });
        });

        // Enter key to place bet
        document.getElementById('betAmount').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.placeBet();
            }
        });
    }

    placeBet() {
        const betAmountInput = document.getElementById('betAmount');
        const betAmount = parseFloat(betAmountInput.value);
        
        if (!betAmount || betAmount > 50000 || betAmount < 1) {
            alert('Please enter a valid bet amount (1-50,000 KES)');
            return;
        }

        if (this.gameState !== 'waiting') {
            alert('Game in progress. Please wait.');
            return;
        }

        this.betAmount = betAmount;
        this.startGame();
    }

    startGame() {
        this.gameState = 'flying';
        this.multiplier = 1.0;
        this.planePosition = 50;
        this.crashMultiplier = this.generateCrashPoint();
        
        this.plane.style.display = 'block';
        this.plane.classList.add('flying');
        this.crashPoint.style.display = 'block';
        this.crashPoint.textContent = `CRASH: ${this.crashMultiplier.toFixed(2)}x`;

        // Disable bet button during game
        document.getElementById('placeBet').disabled = true;
        document.getElementById('placeBet').textContent = 'FLYING...';

        this.gameLoop();
    }

    generateCrashPoint() {
        // Generate random crash point between 1.1x and 10x
        // Higher multipliers are less likely
        const rand = Math.random();
        if (rand < 0.5) return 1.1 + Math.random() * 1.0;      // 50% chance: 1.1x - 2.1x
        if (rand < 0.8) return 2.1 + Math.random() * 2.0;      // 30% chance: 2.1x - 4.1x
        if (rand < 0.95) return 4.1 + Math.random() * 3.0;     // 15% chance: 4.1x - 7.1x
        return 7.1 + Math.random() * 3.0;                      // 5% chance: 7.1x - 10.1x
    }

    gameLoop() {
        if (this.gameState !== 'flying') return;

        // Increase multiplier and move plane
        this.multiplier += 0.01;
        this.planePosition = 50 + ((this.multiplier - 1) / (this.crashMultiplier - 1)) * (this.maxPosition - 100);
        
        this.plane.style.left = `${this.planePosition}px`;
        this.currentMultiplier.textContent = `${this.multiplier.toFixed(2)}x`;
        this.currentMultiplier.style.color = this.getMultiplierColor();

        // Check for crash
        if (this.multiplier >= this.crashMultiplier) {
            this.crash();
            return;
        }

        setTimeout(() => this.gameLoop(), 50);
    }

    getMultiplierColor() {
        if (this.multiplier < 2.0) return '#48bb78'; // Green
        if (this.multiplier < 5.0) return '#ed8936'; // Orange
        return '#e53e3e'; // Red
    }

    crash() {
        this.gameState = 'crashed';
        this.plane.classList.remove('flying');
        
        // Show explosion effect
        this.showExplosion();
        
        // Add to history
        this.addToHistory(this.crashMultiplier);
        
        // Calculate potential win
        const potentialWin = (this.betAmount * this.multiplier).toFixed(2);
        
        // Show crash message
        this.currentMultiplier.textContent = `CRASHED! ${this.multiplier.toFixed(2)}x`;
        this.currentMultiplier.style.color = '#e53e3e';
        
        // Reset after delay
        setTimeout(() => {
            this.resetGame();
            alert(`Game Over! Crash at ${this.multiplier.toFixed(2)}x\nYour bet: ${this.betAmount} KES\nPotential win: ${potentialWin} KES`);
        }, 2000);
    }

    showExplosion() {
        const explosion = document.createElement('div');
        explosion.className = 'explosion';
        explosion.style.left = `${this.planePosition}px`;
        explosion.style.top = '50%';
        
        document.querySelector('.game-area').appendChild(explosion);
        
        setTimeout(() => {
            explosion.remove();
        }, 600);
    }

    addToHistory(multiplier) {
        const historyContainer = document.querySelector('.multiplier-history');
        const historyItem = document.createElement('span');
        historyItem.className = 'history-item';
        historyItem.textContent = `${multiplier.toFixed(2)}x`;
        historyItem.style.background = this.getHistoryColor(multiplier);
        
        historyContainer.insertBefore(historyItem, historyContainer.firstChild);
        
        // Keep only last 4 items
        while (historyContainer.children.length > 4) {
            historyContainer.removeChild(historyContainer.lastChild);
        }
    }

    getHistoryColor(multiplier) {
        if (multiplier < 2.0) return '#48bb78';
        if (multiplier < 5.0) return '#ed8936';
        return '#e53e3e';
    }

    resetGame() {
        this.gameState = 'waiting';
        this.multiplier = 1.0;
        this.currentMultiplier.textContent = '1.00x';
        this.currentMultiplier.style.color = '#48bb78';
        this.plane.style.display = 'block';
        this.plane.style.left = '50px';
        this.crashPoint.style.display = 'none';
        
        // Re-enable bet button
        document.getElementById('placeBet').disabled = false;
        document.getElementById('placeBet').textContent = 'BET';
    }
}

// Initialize game when page loads
document.addEventListener('DOMContentLoaded', () => {
    new AviatorGame();
});