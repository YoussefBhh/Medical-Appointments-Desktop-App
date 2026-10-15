document.getElementById('signupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('email').value;
    const phone = document.getElementById('phone').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const messageDiv = document.getElementById('message');
    
    if (password !== confirmPassword) {
        messageDiv.className = 'message error';
        messageDiv.textContent = 'Les mots de passe ne correspondent pas';
        return;
    }
    
    if (password.length < 6) {
        messageDiv.className = 'message error';
        messageDiv.textContent = 'Le mot de passe doit contenir au moins 6 caractères';
        return;
    }
    
    try {
        const existingUser = await window.electronAPI.dbGet(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );
        
        if (existingUser) {
            messageDiv.className = 'message error';
            messageDiv.textContent = 'Cet email est déjà utilisé';
            return;
        }
        
        const result = await window.electronAPI.dbRun(
            'INSERT INTO users (full_name, email, phone, password, role) VALUES (?, ?, ?, ?, ?)',
            [fullName, email, phone, password, 'patient']
        );
        
        messageDiv.className = 'message success';
        messageDiv.textContent = 'Compte créé avec succès ! Redirection...';
        
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 1500);
        
    } catch (error) {
        messageDiv.className = 'message error';
        messageDiv.textContent = 'Erreur lors de l\'inscription : ' + error.message;
    }
});