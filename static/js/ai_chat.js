// AI Chat Interface JavaScript

class AIChatInterface {
    constructor() {
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.voiceBtn = document.getElementById('voiceBtn');
        this.chatMessages = document.getElementById('chatMessages');
        this.typingIndicator = document.getElementById('typingIndicator');

        this.isRecording = false;
        this.recognition = null;

        this.init();
    }

    init() {
        // Event listeners
        this.sendBtn.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        this.voiceBtn.addEventListener('click', () => this.toggleVoiceRecording());

        // Example command buttons
        document.querySelectorAll('.example-cmd').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const cmd = e.target.getAttribute('data-cmd');
                this.messageInput.value = cmd;
                this.sendMessage();
            });
        });

        // Initialize speech recognition
        this.initSpeechRecognition();

        // Load chat history
        this.loadChatHistory();
    }

    initSpeechRecognition() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            this.recognition.lang = 'en-US';

            this.recognition.onstart = () => {
                this.isRecording = true;
                this.voiceBtn.classList.add('recording');
            };

            this.recognition.onend = () => {
                this.isRecording = false;
                this.voiceBtn.classList.remove('recording');
            };

            this.recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                this.messageInput.value = transcript;
                this.sendMessage();
            };

            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                this.isRecording = false;
                this.voiceBtn.classList.remove('recording');

                if (event.error === 'no-speech') {
                    this.showNotification('No speech detected. Please try again.', 'warning');
                } else if (event.error === 'not-allowed') {
                    this.showNotification('Microphone access denied. Please enable it in your browser settings.', 'error');
                } else {
                    this.showNotification('Voice recognition error. Please try again.', 'error');
                }
            };
        } else {
            this.voiceBtn.style.display = 'none';
            console.warn('Speech recognition not supported in this browser');
        }
    }

    toggleVoiceRecording() {
        if (!this.recognition) {
            this.showNotification('Voice recognition is not supported in your browser', 'error');
            return;
        }

        if (this.isRecording) {
            this.recognition.stop();
        } else {
            this.recognition.start();
        }
    }

    async sendMessage() {
        const message = this.messageInput.value.trim();

        if (!message) {
            return;
        }

        // Clear input
        this.messageInput.value = '';

        // Remove welcome message if it exists
        const welcomeMsg = document.querySelector('.welcome-message');
        if (welcomeMsg) {
            welcomeMsg.remove();
        }

        // Add user message to chat
        this.addMessage(message, 'user');

        // Show typing indicator
        this.showTypingIndicator();

        // Disable input while processing
        this.setInputState(false);

        try {
            // Send message to backend
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message: message })
            });

            const data = await response.json();

            // Hide typing indicator
            this.hideTypingIndicator();

            if (data.success) {
                // Add AI response to chat
                this.addMessage(data.response, 'ai');
            } else {
                this.addMessage('Sorry, I encountered an error: ' + (data.error || 'Unknown error'), 'ai');
            }
        } catch (error) {
            this.hideTypingIndicator();
            this.addMessage('Sorry, I couldn\'t process your request. Please try again.', 'ai');
            console.error('Error sending message:', error);
        } finally {
            // Re-enable input
            this.setInputState(true);
            this.messageInput.focus();
        }
    }

    addMessage(text, type) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message message-${type}`;

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';

        const textP = document.createElement('p');
        textP.className = 'message-text';

        // Convert markdown-style formatting to HTML
        const formattedText = this.formatMessage(text);
        textP.innerHTML = formattedText;

        const timeSpan = document.createElement('span');
        timeSpan.className = 'message-time';
        timeSpan.textContent = this.getCurrentTime();

        contentDiv.appendChild(textP);
        contentDiv.appendChild(timeSpan);
        messageDiv.appendChild(contentDiv);

        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
    }

    formatMessage(text) {
        // Convert **bold** to <strong>
        text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

        // Convert newlines to <br>
        text = text.replace(/\n/g, '<br>');

        // Convert bullet points
        text = text.replace(/^• /gm, '&bull; ');

        return text;
    }

    showTypingIndicator() {
        this.typingIndicator.style.display = 'flex';
        this.scrollToBottom();
    }

    hideTypingIndicator() {
        this.typingIndicator.style.display = 'none';
    }

    setInputState(enabled) {
        this.messageInput.disabled = !enabled;
        this.sendBtn.disabled = !enabled;
        this.voiceBtn.disabled = !enabled;
    }

    scrollToBottom() {
        setTimeout(() => {
            this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
        }, 100);
    }

    getCurrentTime() {
        const now = new Date();
        return now.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    async loadChatHistory() {
        try {
            const response = await fetch('/api/chat/history?limit=20');
            const data = await response.json();

            if (data.success && data.messages && data.messages.length > 0) {
                // Remove welcome message
                const welcomeMsg = document.querySelector('.welcome-message');
                if (welcomeMsg) {
                    welcomeMsg.remove();
                }

                // Add messages to chat
                data.messages.forEach(msg => {
                    this.addMessage(msg.message, 'user');
                    this.addMessage(msg.response, 'ai');
                });
            }
        } catch (error) {
            console.error('Error loading chat history:', error);
        }
    }

    showNotification(message, type = 'info') {
        // Simple notification using browser alert
        // You can replace this with a more sophisticated notification system
        if (type === 'error') {
            alert('Error: ' + message);
        } else if (type === 'warning') {
            alert('Warning: ' + message);
        } else {
            console.log(message);
        }
    }
}

// Initialize chat interface when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AIChatInterface();
});
