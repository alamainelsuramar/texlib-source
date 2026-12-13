// TexLib — version anglaise des pages, sans dupliquer les gabarits.
// Le français reste la langue source : chaque texte affiché est traduit à la volée s'il figure ici,
// et retrouve son texte d'origine au retour au français. Les textes légaux publiés restent en français.
(function () {
  var EN = {
    // Navigation, en-tête, pied de page
    // Appel au don
    'Invitations': 'Invitations', 'vous invite à rejoindre': 'invites you to join', 'Invitation à rejoindre': 'Invitation to join', "Voir l'invitation": 'View invitation',
    'Soutenir TexLib': 'Support TexLib', 'Un projet autoporté': 'A self-funded project', 'Faire un don': 'Donate',
    'Du montant de votre choix.': 'Any amount you choose.', 'Un projet autoporté.': 'A self-funded project.',
    'TexLib est gratuit, sans publicité, et ne revend aucune donnée. Il ne reçoit aucun financement extérieur : le serveur, les sauvegardes et l\'entretien reposent sur ses seuls moyens.':
      'TexLib is free, ad-free, and sells no data. It receives no outside funding: the server, the backups and the upkeep rest on its own means.',
    'Votre soutien, même modeste, permettra de le pérenniser et de le garder ouvert à tous.':
      'Your support, however small, will keep it going and open to everyone.',
    'TexLib est gratuit et sans publicité ; votre soutien permettra de le pérenniser.':
      'TexLib is free and ad-free; your support will help keep it going.',
    'Modèles': 'Templates', 'Garanties': 'Guarantees', 'Code source': 'Source code', 'Se connecter': 'Sign in',
    'Se déconnecter': 'Sign out', 'Mes documents': 'My documents', 'Mes projets': 'My projects',
    'Garder mes fichiers': 'Keep my files', 'Créer un compte': 'Create an account', 'Compte': 'Account',
    'Session sans compte': 'Session without an account',
    'TexLib, accueil': 'TexLib, home', 'Navigation principale': 'Main navigation',
    'Conditions d\'utilisation': 'Terms of use', 'Données personnelles': 'Personal data', 'Contact': 'Contact',
    'Affichage': 'Display', 'Taille du texte': 'Text size', 'Réduire le texte': 'Smaller text',
    'Taille normale': 'Normal size', 'Agrandir le texte': 'Larger text', 'Nuit': 'Night', 'Jour': 'Day',
    'Copyright des auteurs d\'origine conservé.': 'Original authors\' copyright retained.',
    'TexLib est un outil libre pour la science ouverte. Il est fondé sur Overleaf Community Edition et sa version étendue (licence AGPL v3) ; c\'est un projet indépendant d\'Overleaf.':
      'TexLib is a free tool for open science. It is based on Overleaf Community Edition and its extended version (AGPL v3 licence); it is a project independent of Overleaf.',
    'TexLib est un outil libre, fondé sur Overleaf Community Edition et sa version étendue (licence AGPL v3) ; projet indépendant d\'Overleaf.':
      'TexLib is a free tool, based on Overleaf Community Edition and its extended version (AGPL v3 licence); a project independent of Overleaf.',
    'TexLib, fondé sur Overleaf Community Edition (AGPL v3) ; projet indépendant d\'Overleaf.':
      'TexLib, based on Overleaf Community Edition (AGPL v3); a project independent of Overleaf.',

    // Page « Qui développe TexLib »
    'L\'équipe': 'The team', 'Qui développe TexLib': 'Who builds TexLib', 'Qui développe TexLib — TexLib': 'Who builds TexLib — TexLib',
    'Deux chercheurs, un outil ouvert': 'Two researchers, one open tool',
    'TexLib est conçu et entretenu par deux enseignants-chercheurs qui rédigent, relisent et font rédiger des documents scientifiques au quotidien. Leur objectif : un éditeur LaTeX en ligne, libre, sans compte obligatoire, hébergé en Europe et dont le code est public.':
      'TexLib is designed and maintained by two academics who write, review and supervise scientific documents every day. Their goal: an online LaTeX editor that is free, needs no account, is hosted in Europe and has public source code.',
    'Portrait de Mouhamadou Amar': 'Portrait of Mouhamadou Amar', 'Portrait d\'André Château Akué Asseko': 'Portrait of André Château Akué Asseko',
    'Enseignant-chercheur HDR — expert des matériaux durables et du génie civil': 'HDR Associate Professor — expert in sustainable materials and civil engineering',
    'Concepteur et développeur des plateformes techniques et scientifiques, à la croisée de la science des matériaux, du génie civil et du logiciel scientifique. Fondateur du':
      'Designer and developer of technical and scientific platforms, at the crossroads of materials science, civil engineering and scientific software. Founder of the',
    'portail XAMLAB': 'XAMLAB portal',
    'Enseignant-chercheur HDR — procédés polymères et IA': 'HDR Associate Professor — polymer processing and AI',
    'Expert des procédés de la plasturgie et de l\'ingénierie de formation numérique, praticien de l\'IA : il l\'intègre à la recherche et à l\'enseignement en préservant la dimension humaine, le transfert et la professionnalisation.':
      'Expert in polymer processing and digital learning design, AI practitioner: he brings AI into research and teaching while preserving the human dimension, knowledge transfer and professional training.',
    'TexLib repose sur le travail des auteurs d\'Overleaf Community Edition et de sa version étendue, publiés sous licence AGPL v3. Une question, une remarque :':
      'TexLib builds on the work of the authors of Overleaf Community Edition and its extended version, released under the AGPL v3 licence. A question or a comment:',
    'écrivez-nous': 'write to us',
    // Titres d'onglet
    'TexLib — éditeur LaTeX en ligne, libre et sans compte': 'TexLib — free online LaTeX editor, no account needed',
    'Choisir un modèle — TexLib': 'Choose a template — TexLib', 'Créer un compte — TexLib': 'Create an account — TexLib',
    'Mes documents — TexLib': 'My documents — TexLib', 'Nouveau document — TexLib': 'New document — TexLib',
    'Conditions d\'utilisation — TexLib': 'Terms of use — TexLib', 'Données personnelles — TexLib': 'Personal data — TexLib',
    'Contact — TexLib': 'Contact — TexLib',

    // Accueil
    'Modifiez le source : le titre se recompose.': 'Edit the source: the title is typeset again.',
    'Montrer les boîtes et la colle': 'Show boxes and glue',
    'LaTeX, librement': 'LaTeX, freely',
    'TeX compose chaque page en alignant des boîtes, séparées par une colle élastique.': 'TeX typesets each page by lining up boxes, separated by stretchable glue.',
    'Un éditeur LaTeX en ligne, libre et gratuit. Ouvrez un modèle et compilez tout de suite ; créez un compte seulement pour garder vos fichiers ou écrire à plusieurs.':
      'A free and open online LaTeX editor. Open a template and compile right away; create an account only to keep your files or write with others.',
    'Nouveau document': 'New document',
    'Aucune inscription. Un document sans compte est gardé 30 jours dans ce navigateur.': 'No sign-up. A document without an account is kept for 30 days in this browser.',
    'Compilation': 'Compilation', 'TeX Live complet, dans un conteneur isolé et sans réseau': 'Full TeX Live, in an isolated container with no network',
    'Écrire à plusieurs': 'Write together', 'Temps réel, commentaires, suggestions, historique': 'Real time, comments, suggestions, history',
    'Code': 'Code', 'Libre, licence AGPL v3': 'Free software, AGPL v3 licence',
    'Enregistré': 'Saved', 'Compiler': 'Compile', 'Aperçu de l\'éditeur': 'Editor preview',
    'Trois façons de l\'utiliser': 'Three ways to use it',
    'Du premier PDF au manuscrit à plusieurs mains, sans changer d\'outil.': 'From the first PDF to a co-written manuscript, without changing tools.',
    'Sans compte': 'Without an account',
    '« Nouveau document », un modèle, et vous compilez. Rien à remplir. Le document reste 30 jours dans ce navigateur.':
      '“New document”, a template, and you compile. Nothing to fill in. The document stays 30 days in this browser.',
    'Avec un compte': 'With an account',
    'Vos projets sont gardés avec leur historique. Le compte se crée en une étape, à tout moment, sans rien perdre de ce que vous avez écrit.':
      'Your projects are kept with their history. The account is created in one step, at any time, without losing anything you wrote.',
    'À plusieurs': 'Together',
    'Invitez vos coauteurs par e-mail ou par lien. Chacun écrit dans le même document, avec commentaires, suggestions et historique.':
      'Invite your co-authors by email or by link. Everyone writes in the same document, with comments, suggestions and history.',
    'Un article, une thèse ou un rapport à plusieurs mains, dans le même document, sans abonnement.': 'An article, a thesis or a report written together, in the same document, with no subscription.',
    'Temps réel': 'Real time',
    'La frappe de chacun apparaît chez les autres en moins d\'une seconde, et l\'on voit qui est connecté.': 'What each person types appears for the others in under a second, and you can see who is online.',
    'Par e-mail ou par lien, en lecture ou en écriture. Les invitations reçues s\'affichent dans vos documents.': 'By email or by link, read-only or with editing rights. Invitations you receive appear in your documents.',
    'Commentaires et discussion': 'Comments and chat',
    'Commentez un passage, répondez, marquez-le résolu. Chaque projet a sa discussion.': 'Comment on a passage, reply, mark it resolved. Each project has its own chat.',
    'Mode suggestion': 'Suggestion mode',
    'Les modifications deviennent des propositions, que l\'auteur accepte ou refuse une à une.': 'Edits become suggestions that the author accepts or rejects one by one.',
    'Historique': 'History',
    'Qui a écrit quoi et quand, des versions nommées, et le retour à une version antérieure en un clic.': 'Who wrote what and when, named versions, and going back to an earlier version in one click.',
    'Coupures courtes': 'Short outages',
    'Une courte coupure de réseau ne fait rien perdre : vos modifications partent au retour de la connexion.': 'A short network outage loses nothing: your edits are sent when the connection returns.',
    'Partager demande un compte gratuit : jusqu\'à 10 coauteurs en écriture par projet, lecteurs sans limite. Sans compte, vous pouvez ouvrir un document partagé en lecture.':
      'Sharing requires a free account: up to 10 co-authors with editing rights per project, unlimited readers. Without an account, you can open a shared document read-only.',
    'Quatre points de départ': 'Four starting points',
    'Un clic ouvre l\'éditeur avec un document prêt à compiler.': 'One click opens the editor with a document ready to compile.',
    'Article': 'Article', 'Article scientifique, une ou deux colonnes.': 'Scientific article, one or two columns.',
    'Rapport': 'Report', 'Rapport technique ou rapport de stage.': 'Technical report or internship report.',
    'Thèse': 'Thesis', 'Mémoire ou thèse, organisé par chapitres.': 'Dissertation or thesis, organised by chapters.',
    'Présentation': 'Presentation', 'Diapositives Beamer, prêtes à projeter.': 'Beamer slides, ready to present.',
    'Ce que la plateforme garantit': 'What the platform guarantees',
    'Ouvert à tous, sans rien céder sur la protection de vos documents. Chaque garantie est testée avant d\'être affichée.':
      'Open to all, with no compromise on protecting your documents. Each guarantee is tested before it is shown.',
    'Compilation cloisonnée': 'Sandboxed compilation',
    'Chaque compilation tourne dans un conteneur jetable, sans réseau, limité en durée et en mémoire, sans accès aux autres projets.':
      'Each compilation runs in a disposable container, with no network, limited in time and memory, with no access to other projects.',
    'Testé · voir tests/securite': 'Tested · see tests/securite',
    'Documents privés par défaut': 'Documents private by default',
    'Un projet n\'est visible que de vous, tant que vous ne partagez pas son lien.': 'A project is visible only to you until you share its link.',
    'Connexion chiffrée': 'Encrypted connection', 'Tous les échanges avec le serveur passent par HTTPS.': 'All exchanges with the server go through HTTPS.',
    'Code source ouvert': 'Open source code',
    'Le logiciel est publié sous licence AGPL v3 : chacun peut vérifier ce qu\'il fait.': 'The software is published under the AGPL v3 licence: anyone can check what it does.',
    'Sauvegardes': 'Backups', 'Vos données restent les vôtres': 'Your data stays yours',
    'Venir avec un projet existant': 'Bring an existing project',
    'Un projet LaTeX déjà écrit ailleurs se reprend tel quel, dossiers, bibliographie et figures compris.':
      'A LaTeX project written elsewhere comes over as it is, folders, bibliography and figures included.',
    'Téléchargez le source': 'Download the source',
    'Dans votre outil actuel, exportez le projet en archive': 'In your current tool, export the project as a',
    'Déposez l\'archive': 'Drop the archive', 'Glissez le': 'Drag the',
    'sur la liste de vos documents, ou choisissez « Importer ».': 'onto your document list, or choose “Import”.',
    'Continuez d\'écrire': 'Keep writing',
    'Le fichier principal et le compilateur sont détectés ; il reste à compiler.': 'The main file and the compiler are detected; all that is left is to compile.',
    'Questions': 'Questions', 'Les réponses courtes aux questions qu\'on nous pose.': 'Short answers to the questions we are asked.',
    'Faut-il vraiment aucun compte ?': 'Is no account really needed?',
    'Aucun. Un document créé sans compte est lié à ce navigateur et gardé 30 jours après votre dernière visite. Si vous effacez les cookies, vous perdez l\'accès : créez un compte pour le garder.':
      'None. A document created without an account is tied to this browser and kept 30 days after your last visit. If you clear your cookies, you lose access: create an account to keep it.',
    'Que deviennent mes documents si je crée un compte ensuite ?': 'What happens to my documents if I create an account later?',
    'Ils passent sur votre compte, avec leurs fichiers et leur historique. Rien n\'est recopié ni perdu.':
      'They move to your account, with their files and history. Nothing is copied or lost.',
    'Où vivent mes fichiers ?': 'Where do my files live?',
    'Est-ce vraiment collaboratif ?': 'Is it really collaborative?',
    'Oui : plusieurs personnes écrivent en même temps dans le même document, laissent des commentaires et proposent des modifications à accepter ou refuser. Le partage demande un compte gratuit : jusqu\'à 10 coauteurs en écriture par projet, lecteurs sans limite.':
      'Yes: several people write in the same document at the same time, leave comments and suggest changes to accept or reject. Sharing requires a free account: up to 10 co-authors with editing rights per project, unlimited readers.',
    'Quels paquets LaTeX sont disponibles ?': 'Which LaTeX packages are available?',
    'Toute la distribution TeX Live. Les commandes système (': 'The whole TeX Live distribution. System commands (',
    ') sont désactivées, pour la sécurité de tous.': ') are disabled, for everyone\'s safety.',
    'Votre prochain document commence ici.': 'Your next document starts here.',

    // Modèles
    'Par quoi commencer ?': 'Where to start?',
    'Un clic ouvre l\'éditeur avec un document prêt à compiler. Aucun compte n\'est demandé.': 'One click opens the editor with a document ready to compile. No account required.',
    'Des modèles libres, chacun avec son graphisme : un clic ouvre l\'éditeur avec un document prêt à compiler, à adapter à votre guise. Aucun compte n\'est demandé.':
      'Free templates, each with its own design: one click opens the editor with a document ready to compile, to adapt as you like. No account required.',
    'Catégories de modèles': 'Template categories',
    'Filtrer les modèles': 'Filter templates', 'article, thèse, beamer…': 'article, thesis, beamer…', 'article, CV, poster, examen…': 'article, CV, poster, exam…',
    'Article scientifique, une ou deux colonnes, avec résumé et bibliographie.': 'Scientific article, one or two columns, with abstract and bibliography.',
    'Classe': 'Class', 'Moteur': 'Engine', 'Biblio': 'Bibliography', 'Ouvrir dans l\'éditeur': 'Open in the editor',
    'Rapport technique ou rapport de stage, page de garde et table des matières.': 'Technical or internship report, title page and table of contents.',
    'Plan': 'Outline', 'chapitres': 'chapters',
    'Mémoire ou thèse, un fichier par chapitre, prêt pour un long document.': 'Dissertation or thesis, one file per chapter, ready for a long document.',
    'Fichiers': 'Files', 'un par chapitre': 'one per chapter',
    'Diapositives Beamer sobres, prêtes à projeter, avec notes de l\'orateur.': 'Plain Beamer slides, ready to present, with speaker notes.',
    'Format': 'Format',
    'Aucun modèle ne correspond. Essayez « article » ou partez d\'un document vide.': 'No template matches. Try “article” or start from an empty document.',
    'Plutôt une page blanche, ou un projet existant ?': 'Rather a blank page, or an existing project?',
    'Partez d\'un document vide, ou importez une archive': 'Start from an empty document, or import a',
    'Plutôt une page blanche, ou un document existant ?': 'Rather a blank page, or an existing document?',
    'Partez d\'un document vide, convertissez un Word, un PowerPoint ou un PDF, ou importez une archive': 'Start from an empty document, convert a Word, PowerPoint or PDF file, or import a',
    'Word, OpenDocument, RTF, PowerPoint, Markdown ou PDF, converti en LaTeX, sans compte ; le document est gardé 30 jours dans ce navigateur.': 'Word, OpenDocument, RTF, PowerPoint, Markdown or PDF, converted to LaTeX, without an account; the document is kept for 30 days in this browser.',
    'Choisir le fichier': 'Choose the file',
    'Document vide': 'Empty document', 'Importer un .zip': 'Import a .zip',
    // Importer un document (Word, PowerPoint, PDF…)
    'Importer un document': 'Import a document', 'Fichier à convertir': 'File to convert', 'Mise en forme': 'Layout',
    'Word, OpenDocument, RTF, PowerPoint, Markdown ou PDF. Le document est converti en LaTeX sur notre serveur, dans un espace isolé et jetable, puis ouvert dans l\'éditeur.':
      'Word, OpenDocument, RTF, PowerPoint, Markdown or PDF. The document is converted to LaTeX on our server, in an isolated, disposable space, then opened in the editor.',
    '.docx, .odt, .rtf, .pptx, .md ou .pdf': '.docx, .odt, .rtf, .pptx, .md or .pdf',
    'Article': 'Article', 'Rapport': 'Report', 'Thèse': 'Thesis', 'Tel quel': 'As is',
    'Sections, résumé, bibliographie': 'Sections, abstract, bibliography', 'Chapitres et table des matières': 'Chapters and table of contents',
    'Livre, pages liminaires': 'Book, front matter', 'Sans modèle TexLib': 'Without a TexLib template',
    'Une présentation PowerPoint devient une présentation Beamer.': 'A PowerPoint presentation becomes a Beamer presentation.',
    'Annuler': 'Cancel', 'Convertir': 'Convert', 'Conversion en cours…': 'Converting…', 'Document converti': 'Document converted',
    'Le rapport complet est dans le fichier CONVERSION.md du projet.': 'The full report is in the project file CONVERSION.md.',
    'Converti': 'Converted', 'À vérifier': 'To check', 'Fermer': 'Close', 'Ouvrir dans l\'éditeur': 'Open in the editor',
    'Format non reconnu. Formats acceptés : .docx, .odt, .rtf, .pptx, .md, .pdf.': 'Format not recognised. Accepted formats: .docx, .odt, .rtf, .pptx, .md, .pdf.',
    'Ce PDF ne contient pas de texte (document scanné ?). Il ne peut pas être converti.': 'This PDF contains no text (scanned document?). It cannot be converted.',
    'Ce PDF est illisible ou protégé.': 'This PDF is unreadable or protected.', 'Fichier trop volumineux.': 'File too large.',
    'Trop de conversions en une heure. Réessayez plus tard.': 'Too many conversions in one hour. Try again later.',
    'Limite de documents sans compte atteinte. Créez un compte pour en ajouter.': 'Document limit without an account reached. Create an account to add more.',
    'La conversion a échoué. Vérifiez que le document s\'ouvre correctement, puis réessayez.': 'The conversion failed. Check that the document opens correctly, then try again.',
    'le résumé': 'the abstract',
    'PDF : seul le texte est récupéré. Équations, tableaux, images et mise en page sont à reprendre.': 'PDF: only the text is recovered. Equations, tables, images and layout must be redone.',
    'PowerPoint : positions libres, animations, SmartArt et thème graphique ne sont pas repris.': 'PowerPoint: free positions, animations, SmartArt and the visual theme are not carried over.',
    'Aucun texte courant trouvé : le contenu était peut-être dans des en-têtes, des pieds de page ou des zones de texte.': 'No body text found: the content may have been in headers, footers or text boxes.',
    'Mise en page : couleurs, sauts de page, zones de texte, en-têtes et pieds de page ne sont pas repris.': 'Layout: colours, page breaks, text boxes, headers and footers are not carried over.',
    'Le document est gardé 30 jours dans ce navigateur.': 'The document is kept for 30 days in this browser.',
    'Compilation isolée': 'Isolated compilation', 'TeX Live complet, sans réseau ni commandes système.': 'Full TeX Live, with no network or system commands.',
    'Modifiable': 'Editable', 'Chaque modèle est un point de départ : tout se change.': 'Each template is a starting point: everything can be changed.',

    // Nouveau document
    'Modèle choisi :': 'Chosen template:', 'Ouvrir le document': 'Open the document', 'Autre modèle': 'Another template',
    '. Le document s\'ouvre dans l\'éditeur, sans compte ; il est gardé 30 jours dans ce navigateur.':
      '. The document opens in the editor, without an account; it is kept for 30 days in this browser.',

    // Inscription
    'Compte TexLib': 'TexLib account', 'Gardez vos documents.': 'Keep your documents.',
    'Une adresse e-mail et un mot de passe, rien d\'autre. Les documents que vous avez créés sans compte passent sur le vôtre, historique compris.':
      'An e-mail address and a password, nothing else. The documents you created without an account move to yours, history included.',
    'Sans limite de durée': 'No time limit', 'Vos projets restent tant que vous gardez votre compte.': 'Your projects stay as long as you keep your account.',
    'Invitez des coauteurs par lien, avec commentaires et suivi des modifications.': 'Invite co-authors by link, with comments and track changes.',
    'Vos données': 'Your data', 'Export complet et suppression du compte à tout moment.': 'Full export and account deletion at any time.',
    'Adresse e-mail': 'E-mail address', 'Mot de passe': 'Password', 'Afficher': 'Show', 'Masquer': 'Hide',
    '8 caractères au moins. Une phrase courte se retient mieux.': 'At least 8 characters. A short sentence is easier to remember.',
    'J\'accepte les': 'I accept the', 'conditions d\'utilisation': 'terms of use', 'et la': 'and the', 'politique de données': 'data policy',
    'Créer mon compte': 'Create my account',
    'créé(s) sans compte dans ce navigateur seront rattachés à votre compte.': 'created without an account in this browser will be attached to your account.',
    'Mot de passe oublié': 'Forgot password',
    'Aucune publicité, aucun traceur. Votre adresse ne sert qu\'à vous connecter et à récupérer votre mot de passe.':
      'No ads, no trackers. Your address is only used to sign you in and recover your password.',
    'prenom.nom@exemple.fr': 'firstname.lastname@example.com',
    'Adresse e-mail invalide.': 'Invalid e-mail address.',
    'Le mot de passe doit compter de 8 à 72 caractères.': 'The password must be 8 to 72 characters long.',
    'Le mot de passe ressemble trop à l’adresse e-mail. Choisissez-en un autre.': 'The password is too close to the e-mail address. Please choose another one.',
    'Un compte existe déjà avec cette adresse. Connectez-vous.': 'An account already exists with this address. Sign in.',
    'Acceptez les conditions pour continuer.': 'Accept the terms to continue.',
    'Trop de tentatives. Réessayez dans quelques minutes.': 'Too many attempts. Try again in a few minutes.',
    'Une erreur est survenue. Réessayez.': 'Something went wrong. Try again.',
    'Adresse ou mot de passe incorrect.': 'Incorrect address or password.',

    // Tableau
    'Vous travaillez sans compte.': 'You are working without an account.',
    'Vos documents restent accessibles depuis ce navigateur pendant 30 jours après votre dernière visite. Si vous effacez ses cookies, vous en perdez l\'accès. Créez un compte pour les garder, sans rien perdre.':
      'Your documents remain available from this browser for 30 days after your last visit. If you clear its cookies, you lose access. Create an account to keep them, without losing anything.',
    'Rechercher un document': 'Search for a document', 'Filtrer les projets': 'Filter projects',
    'Tous': 'All', 'Les miens': 'Mine', 'Partagés avec moi': 'Shared with me', 'Archivés': 'Archived',
    'Documents': 'Documents', 'Document': 'Document', 'Propriétaire': 'Owner', 'Modifié': 'Modified',
    'Gardé encore': 'Kept for', 'Actions': 'Actions', 'Chargement…': 'Loading…',
    'Aucun document pour l\'instant.': 'No documents yet.', 'Choisissez un modèle': 'Choose a template', 'pour commencer.': 'to start.',
    'Partager un document demande un compte.': 'Sharing a document requires an account.',
    'Votre compte': 'Your account', 'Vos projets sont gardés sans limite de durée, avec leur historique complet.': 'Your projects are kept with no time limit, with their full history.',
    'Projets': 'Projects', 'Réglages, export et suppression du compte': 'Settings, export and account deletion',
    'Compilation cloisonnée, documents privés par défaut.': 'Sandboxed compilation, documents private by default.',
    'Vous': 'You', 'Ouvrir': 'Open', 'Supprimer': 'Delete', 'Hier': 'Yesterday', 'Importer': 'Import',
    'Supprimer ce document ? Cette action est définitive.': 'Delete this document? This cannot be undone.',

    // Aperçu de l'éditeur (accueil)
    'Une ligne bien composée': 'A well-set line', 'A. Chercheuse': 'A. Researcher',
    'Les boîtes s\'alignent sur la ligne de base, la colle absorbe l\'écart entre les mots pour justifier chaque ligne de la page.':
      'Boxes line up on the baseline; glue absorbs the space between words to justify every line of the page.',
    'Sur notre serveur. Vous pouvez tout exporter à tout moment.': 'On our server. You can export everything at any time.',
    'Export complet et suppression du compte en un clic. Hébergement :': 'Full export and account deletion in one click. Hosting:',

    // Textes légaux en attente
    'Ce texte est en préparation. Il sera publié avant l\'ouverture du service au public.': 'This text is being prepared. It will be published before the service opens to the public.',
  };

  // Textes composés (nombres, noms, réglages du serveur)
  // Traductions propres à une page (galerie des modèles), fournies par le serveur.
  var extra = document.getElementById('texlib-traductions');
  if (extra) { try { var t = JSON.parse(extra.textContent); for (var k in t) if (!Object.prototype.hasOwnProperty.call(EN, k)) EN[k] = t[k]; } catch (e) {} }

  function pluriel(n, mot) { return n + ' ' + mot + (+n > 1 ? 's' : ''); }
  var REGLES = [
    [/^Il y a (\d+) minutes?$/, function (m, n) { return pluriel(n, 'minute') + ' ago'; }],
    [/^Il y a (\d+) heures?$/, function (m, n) { return pluriel(n, 'hour') + ' ago'; }],
    [/^Il y a (\d+) jours$/, function (m, n) { return n + ' days ago'; }],
    [/^(\d+) jours?$/, function (m, n) { return pluriel(n, 'day'); }],
    [/^(\d+) documents? sur (\d+) possibles sans compte$/, function (m, n, max) { return pluriel(n, 'document') + ' of ' + max + ' allowed without an account'; }],
    [/^\.docx, \.odt, \.rtf, \.pptx, \.md ou \.pdf ; (\d+) Mo au plus( sans compte)?, (\d+) conversions par heure\.$/, function (m, mo, v, h) { return '.docx, .odt, .rtf, .pptx, .md or .pdf; ' + mo + ' MB at most' + (v ? ' without an account' : '') + ', ' + h + ' conversions per hour.'; }],
    [/^Fichier trop volumineux \((\d+) Mo au plus\)\.$/, function (m, mo) { return 'File too large (' + mo + ' MB at most).'; }],
    [/^(\d+) (titre|équation|diapositive|image|note|citation|renvoi|tableau)(?:s|x)?( vers references\.bib)?$/, function (m, n, mot, bib) {
      var en = { titre: 'heading', 'équation': 'equation', diapositive: 'slide', image: 'image', note: 'footnote', citation: 'citation', renvoi: 'cross-reference', tableau: 'table' }[mot];
      return pluriel(n, en) + (bib ? ' to references.bib' : ''); }],
    [/^(\d+) listes? tapées? à la main$/, function (m, n) { return pluriel(n, 'hand-typed list'); }],
    [/^(\d+) images? au format WMF, EMF, TIFF, BMP, GIF ou SVG, que LaTeX ne lit pas : remplacées? par un cadre, à convertir en PNG\.$/, function (m, n) { return pluriel(n, 'image') + ' in WMF, EMF, TIFF, BMP, GIF or SVG format, which LaTeX cannot read: replaced by a box, to convert to PNG.'; }],
    [/^Texte en gras transformé en titre : (.+)\.$/, function (m, l) { return 'Bold text turned into a heading: ' + l.replace(/« /g, '“').replace(/ »/g, '”') + '.'; }],
    [/^Bibliographie tapée \((\d+) entrées?\) laissée en texte : pour des citations automatiques, saisissez-la dans references\.bib\.$/, function (m, n) { return 'Typed bibliography (' + pluriel(n, 'entry').replace('entrys', 'entries') + ') left as text: for automatic citations, enter it in references.bib.'; }],
    [/^(\d+) (document|projet)s?$/, function (m, n, mot) { return pluriel(n, mot === 'projet' ? 'project' : 'document'); }],
    [/^(\d+) fichiers?$/, function (m, n) { return pluriel(n, 'file'); }],
    [/^Supprimer (.+)$/, function (m, nom) { return 'Delete ' + nom; }],
    [/^Télécharger (.+) en \.zip$/, function (m, nom) { return 'Download ' + nom + ' as .zip'; }],
    [/^Limite de (\d+) documents sans compte atteinte\. Créez un compte pour en ajouter\.$/, function (m, n) { return 'Limit of ' + n + ' documents without an account reached. Create an account to add more.'; }],
    [/^Les projets des comptes sont sauvegardés (.+), hors du serveur, chiffrés\.$/, function (m, f) { return 'Account projects are backed up ' + (f === 'chaque nuit' ? 'every night' : f) + ', off the server, encrypted.'; }],
    [/^Export complet et suppression du compte en un clic\. Hébergement : (.+)\.$/, function (m, l) { return 'Full export and account deletion in one click. Hosting: ' + l + '.'; }],
    [/^Sur notre serveur, (.+)\. Vous pouvez tout exporter à tout moment\.$/, function (m, l) { return 'On our server, ' + l + '. You can export everything at any time.'; }],
    [/^(Article|Rapport|Thèse|Présentation|Document vide) (\d+ \S+ \d{4})$/, function (m, t, d) { return m; }],
  ];

  function traduire(t) {
    if (Object.prototype.hasOwnProperty.call(EN, t)) return EN[t];
    for (var i = 0; i < REGLES.length; i++) {
      var r = t.match(REGLES[i][0]);
      if (r) return REGLES[i][1].apply(null, r);
    }
    return null;
  }

  var ATTRIBUTS = ['aria-label', 'placeholder', 'title', 'alt'];
  var langue = 'fr';
  var originaux = new WeakMap(); // nœud -> texte français
  var attrOriginaux = new WeakMap(); // élément -> { attribut: texte français }
  var enCours = false;
  var poses = new WeakMap(); // nœud -> texte anglais posé par ce script (pour ignorer ses propres mutations)

  function traiterTexte(n) {
    var src = originaux.has(n) ? originaux.get(n) : n.nodeValue;
    var nu = src.replace(/\s+/g, ' ').trim();
    if (!nu) return;
    if (langue === 'en') {
      var en = traduire(nu);
      if (en == null) return;
      if (!originaux.has(n)) originaux.set(n, src);
      var debut = src.match(/^\s*/)[0], fin = src.match(/\s*$/)[0];
      if (n.nodeValue !== debut + en + fin) { n.nodeValue = debut + en + fin; }
      poses.set(n, n.nodeValue);
    } else if (originaux.has(n)) {
      n.nodeValue = originaux.get(n);
      originaux.delete(n); poses.delete(n);
    }
  }
  function traiterElement(el) {
    var memo = attrOriginaux.get(el);
    ATTRIBUTS.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var src = memo && memo[a] != null ? memo[a] : el.getAttribute(a);
      if (langue === 'en') {
        var en = traduire(src.trim());
        if (en == null) return;
        if (!memo) { memo = {}; attrOriginaux.set(el, memo); }
        if (memo[a] == null) memo[a] = src;
        if (el.getAttribute(a) !== en) el.setAttribute(a, en);
      } else if (memo && memo[a] != null) {
        el.setAttribute(a, memo[a]); delete memo[a];
      }
    });
  }
  function parcourir(racine) {
    if (racine.nodeType === 3) { traiterTexte(racine); return; }
    if (racine.nodeType !== 1 || /^(SCRIPT|STYLE|CODE|PRE|TEXTAREA)$/.test(racine.nodeName)) return;
    if (racine.closest && racine.closest('[data-sans-traduction], .code, .source, pre, code')) return;
    traiterElement(racine);
    var w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 1) return /^(SCRIPT|STYLE|CODE|PRE|TEXTAREA)$/.test(n.nodeName) || n.hasAttribute('data-sans-traduction') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) traiterTexte(n); else traiterElement(n); }
  }
  var titreFr = null;
  function appliquer(l) {
    langue = l === 'en' ? 'en' : 'fr';
    enCours = true;
    document.documentElement.lang = langue;
    if (titreFr == null) titreFr = document.title;
    document.title = langue === 'en' ? (traduire(titreFr) || titreFr) : titreFr;
    parcourir(document.body);
    enCours = false;
  }
  new MutationObserver(function (ms) {
    if (enCours || langue === 'fr') return;
    enCours = true;
    ms.forEach(function (m) {
      if (m.type === 'characterData') {
        if (poses.get(m.target) === m.target.nodeValue) return;
        originaux.delete(m.target); traiterTexte(m.target);
      }
      else if (m.type === 'attributes') {
        var memo = attrOriginaux.get(m.target), v = m.target.getAttribute(m.attributeName);
        if (memo && memo[m.attributeName] != null && traduire(memo[m.attributeName].trim()) === v) return;
        if (memo) delete memo[m.attributeName]; traiterElement(m.target);
      }
      else m.addedNodes.forEach(parcourir);
    });
    enCours = false;
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });

  // Pour les boîtes de dialogue du script des pages
  window.TexLibLangue = { appliquer: appliquer, t: function (s) { return langue === 'en' ? (traduire(s) || s) : s; }, langue: function () { return langue; } };
})();
