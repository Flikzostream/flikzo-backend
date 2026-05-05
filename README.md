# Flikzo Backend

Backend Node.js/Express pour Flikzo :
- connexion admin
- ajout de films/séries
- upload vidéo
- liste des films
- demandes d'ajouts
- fichiers vidéo accessibles à tout le monde via `/uploads/...`

## Lancer en local

```bash
npm install
cp .env.example .env
npm start
```

API locale : `http://localhost:3000`

Compte admin par défaut :
- email : `admin@flikzo.fr`
- mot de passe : `admin123`

## Déployer sur Render

1. Mets ce dossier dans un repo GitHub.
2. Va sur Render > New > Web Service.
3. Connecte ton repo.
4. Build Command : `npm install`
5. Start Command : `npm start`
6. Ajoute les variables :
   - `JWT_SECRET`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
   - `PUBLIC_URL` = ton URL Render
7. Clique Deploy.

IMPORTANT : sur un plan gratuit, les fichiers uploadés peuvent disparaître au redémarrage du service. Pour de vraies vidéos visibles par tout le monde longtemps, utilise un disque persistant Render ou un stockage externe (Supabase Storage, Cloudinary, S3, etc.).
