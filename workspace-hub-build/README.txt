WORKSPACE HUB — VERSIONE WINDOWS (x64)

CREAZIONE DELL'.EXE (AUTOMATICA)
1. Estrai la cartella e fai doppio clic su Crea-App-Windows.bat. Basta questo:
   non serve installare nulla. Lo script scarica Node.js (portatile) se manca, installa
   Electron, crea gli .exe in release\ e avvia l'installazione.
   Opzioni dal prompt: Crea-App-Windows.bat -NoInstall  oppure  -Silent
2. Attendi il completamento (serve Internet al primo build).
Per provarla senza creare l'exe: npm install, poi npm start.

Differenze rispetto a macOS: scorciatoie con Ctrl al posto di ⌘
(Ctrl+K, Ctrl+N, Ctrl+1…9, Ctrl+Maiusc+Spazio globale), icona nell'area di notifica
accanto all'orologio, Impostazioni ed Esci nel menu File. Il contatore dei non letti
compare nel tooltip dell'icona e nelle schede, non sull'icona della barra applicazioni.
L'exe non è firmato: SmartScreen può mostrare un avviso ("Maggiori informazioni" > "Esegui comunque").
Se npm segnala errori sui link simbolici, attiva la Modalità sviluppatore di Windows.

------------------------------------------------------------
WORKSPACE HUB 2.0 — APP MACOS (APPLE SILICON)

Launcher multi-ambiente per le tue web app. Ogni workspace si apre in una finestra
dedicata con sessione (login, cookie, storage) completamente isolata.

NOVITÀ DELLA 2.0
Dashboard
- Barra laterale con Start, ambienti e "Aperti ora" (con chiusura rapida).
- Pagina Start: aperti ora, preferiti, usati di recente, riepilogo ambienti.
- Tre viste: schede, icone, elenco. Gruppi come filtri.
- Preferiti, duplica, sposta, riordina trascinando le schede
  (trascina una scheda su un ambiente nella barra laterale per spostarla).
- Ricerca rapida ⌘K (workspace e comandi), ricerca nella pagina con ⌘F, ⌘1…⌘9 per gli ambienti.
- Logo del sito (favicon) come icona; contatore dei messaggi non letti dal titolo della pagina
  (es. "(3) Posta") sulla scheda, nella barra laterale e sull'icona nel Dock.
- Tema Auto / Chiaro / Scuro.
- Finestre di dialogo vere per ambienti ed eliminazioni (prima usavano prompt(), che Electron non supporta).
- Suggerimenti di partenza nella schermata vuota (non vengono aggiunti da soli).
Finestre dei workspace
- Posizione e dimensione ricordate per ogni workspace.
- Menu contestuale (copia, incolla, link, immagini, correttore ortografico) e menu app completo in italiano.
- ⌘[ e ⌘] indietro/avanti, ⌘R ricarica, zoom, schermo intero.
- Pagina di errore con "Riprova" se un sito non si carica.
- User agent senza "Electron": molti siti, login Google compreso, funzionano meglio.
- Link verso altri siti si aprono nel browser; popup di login/OAuth e mailto/tel gestiti correttamente.
- Permessi limitati a notifiche, microfono/camera, schermo intero e appunti.
Sistema
- Barra dei menu: apri workspace per ambiente, passa a uno già aperto, contatore non letti.
- Scorciatoia globale ⇧⌘Spazio per mostrare/nascondere la dashboard.
- Opzioni: avvio al login, ripristino finestre all'avvio.
- Una sola istanza dell'app.
- Disconnetti un workspace cancellandone la sessione; eliminandolo, la sessione viene cancellata.
- Backup: esporta e importa la configurazione (senza password né sessioni).
- Dati su file con scrittura sicura e copia di backup (hub-data.backup.json).
- Ripristino delle finestre affidabile, gestito dal programma e non più da un timer.

NUOVO LOGO E ICONE
- Logo "H" con forma e margini corretti per macOS (Dock, Launchpad), più versione monocromatica per la barra dei menu.
- Set di icone SVG coerente al posto dei caratteri unicode; i vecchi simboli degli ambienti vengono convertiti da soli.
- Le altre proposte di logo sono in logo-proposte/ (file SVG).

AGGIORNAMENTO DALLA 1.0
I tuoi ambienti e workspace vengono migrati automaticamente al primo avvio; gli stessi
identificativi mantengono login e sessioni. La cartella dati resta compatibile con la versione
precedente (claude-multi-workspace-mac).

CREAZIONE DELL'APP
1. Estrai la cartella sul Mac.
2. Fai clic destro su Crea-App-Mac.command e scegli Apri.
3. Se macOS mostra un avviso, autorizza l'apertura in Privacy e Sicurezza.
4. Attendi il completamento: DMG e ZIP saranno in release/.
5. Apri il DMG e trascina Workspace Hub in Applicazioni.
Per provarla senza creare l'app: npm install, poi npm start.

REQUISITI
- macOS su Apple Silicon (M1 o successivo)
- Node.js 18 o successivo con npm
- Connessione Internet al primo build

LIMITAZIONI
Alcuni siti possono limitare i browser incorporati, le passkey, alcuni SSO o i contenuti DRM.
Il pacchetto non è firmato né notarizzato: al primo avvio macOS potrebbe mostrare un avviso.
Le funzioni che richiedono l'app installata (avvio al login) non agiscono con "npm start".
