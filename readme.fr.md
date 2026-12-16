# Projects Start Page

**Une page d’accueil pour VS Code qui affiche votre dossier de projets à côté de vos projets récents.**

La page d’accueil intégrée à VS Code ne présente que quelques dossiers récents. Cette extension ouvre sa propre page lorsque VS Code démarre sans dossier et rassemble tout au même endroit : l’arborescence de votre dossier de projets et une grille consultable de vos projets récents, que vous pouvez épingler, étiqueter et annoter.

**Configuration initiale**

![Projects Start Page : arborescence des projets à gauche et grille des projets récents à droite](images/screenshot-plain.png)

**Avec épingles, notes, étiquettes de couleur et icônes**

![Projects Start Page avec des projets épinglés, des notes, des couleurs et des icônes personnalisées](images/screenshot-customised.png)

## Fonctionnalités

- **Votre dossier de projets sous forme d’arborescence.** Ouvrez tout ce qu’il contient, même les projets que vous n’avez pas ouverts récemment. Les groupes (dossiers ne contenant que d’autres dossiers) se déplient ; un clic ouvre un projet.
- **Projets récents dans une grille.** Par défaut, trois colonnes de sept projets, étirées sur la hauteur du dossier de projets. Vous pouvez choisir un autre nombre de colonnes et de lignes, ou laisser le nombre de lignes s’adapter à la hauteur.
- **Projets ouverts en surbrillance.** Tout projet ouvert dans une fenêtre de VS Code ressort dans la grille comme dans l’arborescence, et la page suit les fenêtres qui s’ouvrent et se ferment.
- **Recherche** par nom, emplacement, note ou hôte distant, parmi tous les projets récents.
- **Tri** par date d’ouverture, nom ou emplacement, et **filtres** avec les deux boutons à côté de la liste : masquer les projets introuvables, n’afficher que les épinglés.
- **Épinglage** des projets en haut de la liste, avec le bouton punaise de chaque carte. Réorganisez-les avec les flèches sur les cartes, ou cliquez sur le numéro d’une carte pour saisir sa position. Les épingles et leur ordre restent même si VS Code retire un projet de sa liste récente.
- **Notes et étiquettes de couleur** sur chaque projet, affichées sur sa carte et prises en compte par la recherche.
- **Icônes personnalisées** : emoji, texte court ou image. Sinon, l’extension utilise les fichiers `icon.png`, `logo.svg`, `favicon.ico` et similaires trouvés dans le projet.
- **Projets distants et multi-racines** (SSH, WSL, conteneurs de développement, Codespaces, fichiers `.code-workspace`) rouverts exactement comme ils étaient.
- **Nouveau projet** crée un dossier dans votre dossier de projets et l’ouvre.
- **Utilisation au clavier** : ouvrez une carte avec `1` à `9`, déplacez-vous avec les flèches et lancez la recherche avec `/`.

Les épingles, notes, couleurs et le mode de tri sont synchronisés entre vos machines avec Settings Sync.

## Pour commencer

1. Installez Projects Start Page.
2. Définissez `projectsStartPage.projectsRoot` sur le dossier contenant vos projets (par exemple `C:\Projects` ou `~/code`). Si le paramètre est vide, l’extension utilise `files.dialog.defaultPath` de VS Code, puis votre dossier personnel.
3. Ouvrez une nouvelle fenêtre. La page d’accueil apparaît à chaque démarrage de VS Code sans dossier. À tout moment, le bouton « maison » à gauche de la barre d’état l’ouvre aussi, de même que la commande **Projects Start Page : Afficher la page d’accueil** de la palette.

Au premier lancement, l’extension définit `workbench.startupEditor` sur `none` afin que la page d’accueil de VS Code ne s’ouvre pas en même temps.

## Utilisation

### Dossier de projets (à gauche)

- Cliquez sur un **projet** pour l’ouvrir. S’il contient des sous-dossiers, sa flèche permet de les déplier et d’ouvrir directement un sous-dossier.
- Cliquez sur un **groupe** pour le déplier ; double-cliquez pour ouvrir le dossier du groupe lui-même.
- Saisissez du texte dans le filtre pour réduire l’arborescence. `Entrée` ouvre le premier résultat.

Un dossier est considéré comme un projet s’il contient des fichiers ou un marqueur de dépôt tel que `.git` ou `.vscode`. Un dossier qui ne contient que d’autres dossiers est considéré comme un groupe.

### Projets récents (à droite)

| Touche | Action |
|---|---|
| Flèches, Début, Fin, Page précédente, Page suivante | Naviguer entre les cartes et les pages |
| `1` à `9` | Ouvrir le projet portant ce numéro |
| `Maj` + `1` à `9` | Ouvrir le projet dans une nouvelle fenêtre |
| `Entrée` | Ouvrir le projet sélectionné (`Ctrl` + `Entrée` : nouvelle fenêtre) |
| `P` | Épingler ou désépingler |
| `Alt` + `Maj` + flèche gauche ou droite | Déplacer un projet épinglé d’une place |
| `N` | Saisir la position du projet parmi les épinglés ; l’épingle s’il ne l’est pas (`Entrée` : valider, `Échap` : annuler) |
| `T` | Modifier la note et la couleur |
| `Suppr` | Retirer des projets récents un projet manquant |
| `/` | Rechercher |

Faites un clic droit sur un projet pour accéder aux mêmes actions, ainsi qu’à **Afficher dans l’Explorateur de fichiers**, **Choisir une icône...** et **Retirer des éléments récents**. Un clic du milieu ou `Ctrl` + clic ouvre un projet dans une nouvelle fenêtre.

La numérotation des cartes continue d’une page à l’autre ; les touches `1` à `9` ouvrent les cartes portant ces numéros, depuis n’importe quelle page. La position saisie est le rang parmi tous les épinglés, toutes pages comprises ; les autres se décalent. Sur un projet non épinglé, elle l’épingle à cet endroit. Au-delà du nombre d’épinglés, le projet se place juste après le dernier. Après une réorganisation, l’ordre choisi passe avant le tri, et les nouveaux épinglés viennent après ceux déjà réorganisés.

L’engrenage en haut à droite ouvre les paramètres et les liens de commentaires.

## Paramètres

| Paramètre | Valeur par défaut | Description |
|---|---|---|
| `projectsStartPage.projectsRoot` | `""` | Dossier affiché dans la colonne de gauche. Si vide, utilise `files.dialog.defaultPath`, puis votre dossier personnel. |
| `projectsStartPage.recent.hideMissing` | `false` | Masquer les projets récents dont le dossier est introuvable. Les projets épinglés restent toujours affichés. Réglable aussi dans la liste de tri. |
| `projectsStartPage.recent.pinnedOnly` | `false` | N’afficher que les projets épinglés. Réglable aussi dans la liste de tri. |
| `projectsStartPage.grid.columns` | `3` | Nombre de colonnes de la grille des projets récents. |
| `projectsStartPage.grid.rows` | `"7"` | Nombre de lignes : `auto` adapte la grille à la hauteur du dossier de projets, ou choisissez une valeur de 1 à 12. |
| `projectsStartPage.layout.maxWidth` | `"1280px"` | Largeur maximale de la page : en pixels (`1280px`) ou en pourcentage de la fenêtre (`90%`). Sans effet si les deux marges sont définies. |
| `projectsStartPage.layout.marginLeft` | `"auto"` | Marge gauche : en pixels (`70px`) ou en pourcentage de la fenêtre (`5%`), 40 % au plus. `auto` centre la page dans la limite de `layout.maxWidth`. |
| `projectsStartPage.layout.marginRight` | `"auto"` | Marge droite, mêmes valeurs. |
| `projectsStartPage.layout.maxHeight` | `"720px"` | Hauteur maximale du dossier de projets : en pixels ou en pourcentage de la fenêtre (`80%`). En dessous de cette limite, il occupe l’espace libre de la fenêtre. |
| `projectsStartPage.layout.recentAlign` | `"fill"` | `fill` étire les cartes sur la hauteur du dossier de projets ; `top`, `center` et `bottom` gardent leur hauteur naturelle et placent la colonne. |
| `projectsStartPage.statusBar.show` | `true` | Afficher le bouton « maison » à gauche de la barre d’état. |
| `projectsStartPage.header.show` | `true` | Afficher le titre et le sous-titre. |
| `projectsStartPage.header.title` | `"Bienvenue dans VS Code"` | Texte du titre. Vide, il est masqué. |
| `projectsStartPage.header.subtitle` | `"Reprenez un projet récent ou trouvez-en un dans ${projectsRoot}"` | Texte du sous-titre. `${projectsRoot}` est remplacé par le chemin du dossier de projets. Vide, il est masqué. |
| `projectsStartPage.newWindowTriggers` | `["modifierClick", "middleClick"]` | Façons d’ouvrir dans une nouvelle fenêtre : `button`, `modifierClick` (Ctrl/Cmd + clic) ou `middleClick`. |
| `projectsStartPage.projectIcons` | `{}` | Icône par dossier : emoji, texte court ou chemin d’image. Le plus simple est de faire un clic droit sur un projet. |
| `projectsStartPage.iconBackground` | `"#ffffff"` | Couleur sous les icônes des cartes, au format `#rgb` ou `#rrggbb`. `auto` reprend la couleur du thème. |

## Commentaires et contributions

Vous avez trouvé un problème ou une idée ? [Ouvrez une issue](https://github.com/jwlei/projects-start-page/issues). Les demandes de tirage sont les bienvenues : consultez [le dépôt](https://github.com/jwlei/projects-start-page).

Vous pouvez aussi cliquer sur l’engrenage de la page d’accueil ou exécuter **Projects Start Page : Signaler un problème ou suggérer une fonctionnalité**.

Pour compiler le projet :

```sh
npm install
npm test        # compile le projet et exécute les tests unitaires
```

Appuyez ensuite sur `F5` dans VS Code pour lancer un hôte de développement d’extension.

## Crédits

Basé sur [Custom Welcome Page](https://github.com/SublimeAli/visualstudiocode-welcome-page) d’Ali Madjaji (MIT).

## Licence

[MIT](LICENSE.txt)
