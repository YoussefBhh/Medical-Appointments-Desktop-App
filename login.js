document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const messageDiv = document.getElementById('message');
    
    try {
        const user = await window.electronAPI.dbGet(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );
        
        if (!user) {
            messageDiv.className = 'message error';
            messageDiv.textContent = 'Email ou mot de passe incorrect';
            return;
        }
        
        if (user.password !== password) {
            messageDiv.className = 'message error';
            messageDiv.textContent = 'Email ou mot de passe incorrect';
            return;
        }
        
        localStorage.setItem('currentUser', JSON.stringify({
            id: user.id,
            full_name: user.full_name,
            email: user.email,
            role: user.role || 'patient'
        }));
        
        messageDiv.className = 'message success';
        messageDiv.textContent = 'Connexion réussie ! Redirection...';
        
        setTimeout(() => {
            if (user.role === 'doctor') {
                window.location.href = 'admin dashboard.html';
            } else {
                window.location.href = 'menu.html';
            }
        }, 1000);
        
    } catch (error) {
        messageDiv.className = 'message error';
        messageDiv.textContent = 'Erreur de connexion : ' + error.message;
        console.error(error);
    }
});