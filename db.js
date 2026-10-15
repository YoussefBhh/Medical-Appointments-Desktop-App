const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class Database {
    constructor() {
        const dbPath = path.join(__dirname, 'data', 'database.sqlite');
        const dataDir = path.dirname(dbPath);

        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        this.db = new sqlite3.Database(dbPath);
        this.init();
    }

    init() {
        this.db.serialize(() => {
            this.db.run(`
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    phone TEXT,
                    role TEXT DEFAULT 'patient',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `);

            this.db.run(`
                CREATE TABLE IF NOT EXISTS doctors (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    full_name TEXT NOT NULL,
                    specialty TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    phone TEXT,
                    schedule TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `);

            this.db.run(`
                CREATE TABLE IF NOT EXISTS appointments (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    doctor_id INTEGER NOT NULL,
                    appointment_date DATE NOT NULL,
                    appointment_time TIME NOT NULL,
                    status TEXT DEFAULT 'pending',
                    notes TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id),
                    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
                )
            `);

            this.db.run(`
                CREATE TABLE IF NOT EXISTS notifications (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    appointment_id INTEGER,
                    title TEXT NOT NULL,
                    message TEXT NOT NULL,
                    type TEXT DEFAULT 'info',
                    is_read INTEGER DEFAULT 0,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id),
                    FOREIGN KEY (appointment_id) REFERENCES appointments(id)
                )
            `);

            this.db.get("SELECT COUNT(*) as count FROM doctors", (err, row) => {
                if (err || !row || row.count > 0) return;
                this.seedDoctors();
            });

            this.seedDoctorAccount();
        });
    }

    seedDoctors() {
        const doctors = [
            ['Dr. Ahmed Ben Ali',    'Cardiologie',   'dr.ahmed@med.tn',    '71 123 456', 'Lun-Ven: 8h-16h'],
            ['Dr. Fatima Trabelsi',  'Dermatologie',  'dr.fatima@med.tn',   '71 234 567', 'Lun-Mar: 9h-17h'],
            ['Dr. Karim Gharbi',     'Pédiatrie',     'dr.karim@med.tn',    '71 345 678', 'Lun-Sam: 8h-14h'],
            ['Dr. Salma Mejri',      'Neurologie',    'dr.salma@med.tn',    '71 456 789', 'Mar-Jeu: 10h-18h'],
            ['Dr. Youssef Karray',   'Ophtalmologie', 'dr.youssef@med.tn',  '71 567 890', 'Lun-Ven: 8h-12h']
        ];

        const stmt = this.db.prepare(
            'INSERT OR IGNORE INTO doctors (full_name, specialty, email, phone, schedule) VALUES (?, ?, ?, ?, ?)'
        );
        doctors.forEach(doc => stmt.run(doc));
        stmt.finalize();
        console.log('✅ Demo doctors seeded');
    }

    seedDoctorAccount() {
        const accounts = [
            ['Dr. Ahmed Ben Ali',    'dr.ahmed@med.tn',   '1234'],
            ['Dr. Fatima Trabelsi',  'dr.fatima@med.tn',  '1234'],
            ['Dr. Karim Gharbi',     'dr.karim@med.tn',   '1234'],
            ['Dr. Salma Mejri',      'dr.salma@med.tn',   '1234'],
            ['Dr. Youssef Karray',   'dr.youssef@med.tn', '1234']
        ];

        accounts.forEach(([name, email, password]) => {
            this.db.run(
                `INSERT OR IGNORE INTO users (full_name, email, password, phone, role) 
                 VALUES (?, ?, ?, ?, ?)`,
                [name, email, password, '', 'doctor'],
                function(err) {
                    if (!err && this.changes > 0) {
                        console.log(`✅ Doctor account created (${email} / ${password})`);
                    }
                }
            );
        });
    }

    query(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }

    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function (err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, changes: this.changes });
            });
        });
    }

    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }
}

module.exports = Database;