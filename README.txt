ROYAL CHESS ONLINE

Pliki:
- server.js i package.json: serwer Node.js do wdrożenia na Render
- public/: strona do wdrożenia na Netlify

WAŻNE:
1. Najpierw wdroż server.js + package.json na Render jako Web Service.
   Build Command: npm install
   Start Command: npm start
2. Skopiuj adres Render, np. https://twoj-serwer.onrender.com
3. W public/script.js zmień wartość SERVER_URL z:
   https://WSTAW-TUTAJ-ADRES-RENDER.onrender.com
   na prawdziwy adres Render.
4. Wgraj zawartość folderu public na Netlify (Netlify Drop).

Nie udostępniaj żadnych haseł ani tokenów.
