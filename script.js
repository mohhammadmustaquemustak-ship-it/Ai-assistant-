// --- CONSTANTS & STATE ---
let userName = '';
let chatHistory = [];
let isRecording = false;

// --- DOM ELEMENTS ---
const loginScreen = document.getElementById('login-screen');
const chatScreen = document.getElementById('chat-screen');
const usernameInput = document.getElementById('username-input');
const loginBtn = document.getElementById('login-btn');
const chatBox = document.getElementById('chat-box');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const micBtn = document.getElementById('mic-btn');
const typingIndicator = document.getElementById('typing-indicator');
const statusBar = document.getElementById('status-bar');
const sendSound = document.getElementById('send-sound');

// --- INITIALIZATION ---
window.onload = () => {
    checkNetwork();
    const storedName = localStorage.getItem('horu_username');
    if (storedName) {
        userName = storedName;
        loadChatHistory();
        showChatScreen();
    }
};

// --- NETWORK DETECTION ---
window.addEventListener('online', checkNetwork);
window.addEventListener('offline', checkNetwork);

function checkNetwork() {
    if (!navigator.onLine) {
        statusBar.style.display = 'block';
        statusBar.innerText = 'You are offline';
        statusBar.style.background = '#ff4757';
    } else {
        statusBar.style.display = 'none';
    }
}

// --- LOGIN LOGIC ---
loginBtn.addEventListener('click', handleLogin);
usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleLogin();
});

function handleLogin() {
    const name = usernameInput.value.trim();
    if (name) {
        userName = name;
        localStorage.setItem('horu_username', userName);
        showChatScreen();
        
        // Welcome message if new
        if (chatHistory.length === 0) {
            setTimeout(() => {
                appendMessage('ai', `Hello ${userName}! I'm Horu AI. How can I assist you today?`);
            }, 500);
        }
    }
}

function showChatScreen() {
    loginScreen.style.display = 'none';
    chatScreen.style.display = 'flex';
    scrollToBottom();
}

// --- CHAT LOGIC ---
sendBtn.addEventListener('click', sendMessage);
chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

function sendMessage() {
    const text = chatInput.value.trim();
    if (!text || !navigator.onLine) return;

    // Play sound (if loaded properly)
    if(sendSound) {
        sendSound.currentTime = 0;
        sendSound.play().catch(e => console.log('Audio play prevented'));
    }

    // User Message
    appendMessage('user', text);
    chatInput.value = '';
    
    // Show Typing
    typingIndicator.style.display = 'flex';
    chatBox.appendChild(typingIndicator);
    scrollToBottom();

    // Fetch AI Response via Vercel Serverless Function
    fetchAIResponse(text);
}

function appendMessage(role, text) {
    const div = document.createElement('div');
    div.classList.add('message', role === 'user' ? 'user-msg' : 'ai-msg');
    div.innerText = text;
    chatBox.insertBefore(div, typingIndicator);
    
    chatHistory.push({ role, text });
    localStorage.setItem('horu_history', JSON.stringify(chatHistory));
    scrollToBottom();
}

function scrollToBottom() {
    setTimeout(() => {
        chatBox.scrollTop = chatBox.scrollHeight;
    }, 50);
}

function loadChatHistory() {
    const storedHistory = localStorage.getItem('horu_history');
    if (storedHistory) {
        chatHistory = JSON.parse(storedHistory);
        chatHistory.forEach(msg => {
            const div = document.createElement('div');
            div.classList.add('message', msg.role === 'user' ? 'user-msg' : 'ai-msg');
            div.innerText = msg.text;
            chatBox.appendChild(div);
        });
        chatBox.appendChild(typingIndicator);
    }
}

// --- AI API INTEGRATION (Vercel Backend) ---
async function fetchAIResponse(userText) {
    try {
        // Calling the Vercel serverless function
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: userText })
        });

        const data = await response.json();
        typingIndicator.style.display = 'none';

        if (data.reply) {
            appendMessage('ai', data.reply);
            speakText(data.reply); // Read response aloud
        } else {
            appendMessage('ai', "Error: Could not get response.");
        }

    } catch (error) {
        typingIndicator.style.display = 'none';
        appendMessage('ai', "Server Connection failed. Please try again.");
    }
}

// --- VOICE FEATURES (Speech-to-Text) ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-IN'; // Set to Hindi/English mix support

    micBtn.addEventListener('click', () => {
        if (isRecording) {
            recognition.stop();
        } else {
            recognition.start();
        }
    });

    recognition.onstart = () => {
        isRecording = true;
        micBtn.classList.add('recording');
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        chatInput.value = transcript;
        sendMessage(); // Auto-send after voice input
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        isRecording = false;
        micBtn.classList.remove('recording');
    };

    recognition.onend = () => {
        isRecording = false;
        micBtn.classList.remove('recording');
    };
} else {
    micBtn.style.display = 'none'; // Hide if not supported
}

// --- AI VOICE REPLY (Text-to-Speech) ---
function speakText(text) {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-IN'; 
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        
        const voices = window.speechSynthesis.getVoices();
        const preferredVoice = voices.find(v => v.name.includes('Google') || v.name.includes('Natural')) || voices[0];
        if (preferredVoice) utterance.voice = preferredVoice;

        window.speechSynthesis.speak(utterance);
    }
}

if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}
