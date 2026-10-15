const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser) {
    window.location.href = 'login.html';
}

// ============ CHAT UI ============

function addMessage(text, isUser = false) {
    const container = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = isUser ? 'message-user' : 'message-ai';

    messageDiv.innerHTML = `
        <div class="message-avatar">${isUser ? '👤' : '🤖'}</div>
        <div class="message-content">${text}</div>
    `;

    container.appendChild(messageDiv);
    container.scrollTop = container.scrollHeight;
}

function addTypingIndicator() {
    const container = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.className = 'message-ai';
    div.id = 'typingIndicator';
    div.innerHTML = `
        <div class="message-avatar">🤖</div>
        <div class="message-content" style="color:#999;font-style:italic;">En train de répondre...</div>
    `;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function removeTypingIndicator() {
    const el = document.getElementById('typingIndicator');
    if (el) el.remove();
}

// Historique de la conversation (multi-tour)
const conversationHistory = [];

// ============ APPEL GROK VIA IPC (clé sécurisée dans main.js) ============
async function getAIResponse(userMessage) {
    conversationHistory.push({ role: 'user', content: userMessage });

    try {
        const result = await window.electronAPI.grokChat(conversationHistory);

        if (result.error) {
            console.error('Grok error:', result.error);
            conversationHistory.pop();
            return `Erreur : ${result.error}`;
        }

        conversationHistory.push({ role: 'assistant', content: result.reply });
        return result.reply;

    } catch (error) {
        console.error('IPC error:', error);
        conversationHistory.pop();
        return "Désolé, une erreur s'est produite. Vérifiez votre connexion et réessayez.";
    }
}

// ============ ENVOI DU MESSAGE ============
async function sendMessage() {
    const input = document.getElementById('userInput');
    const question = input.value.trim();
    if (!question) return;

    input.value = '';
    input.disabled = true;
    document.querySelector('.btn-send').disabled = true;

    addMessage(question, true);
    addTypingIndicator();

    const response = await getAIResponse(question);

    removeTypingIndicator();
    addMessage(response);

    input.disabled = false;
    document.querySelector('.btn-send').disabled = false;
    input.focus();
}

function askQuestion(question) {
    document.getElementById('userInput').value = question;
    sendMessage();
}

function handleKeyPress(event) {
    if (event.key === 'Enter') sendMessage();
}

function goBack() {
    window.location.href = 'menu.html';
}