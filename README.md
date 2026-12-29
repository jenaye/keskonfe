# 🗺️ keskonfé

Carte interactive open-source des activités pour enfants dans les Hauts-de-France (et au-delà).

> **Le but :** aider les parents à trouver facilement des idées de sorties avec leurs enfants, en filtrant par âge, prix et type d'activité.

## 🚀 Démo

Le site est hébergé sur GitHub Pages — aucun compte, aucune auth, c'est 100% statique.

## ✨ Fonctionnalités

- Carte Leaflet avec marqueurs colorés par catégorie
- Clustering automatique quand il y a beaucoup de lieux
- Filtres : âge, prix, type d'activité, événements temporaires, sans réservation
- Recherche dynamique par nom / description / adresse
- Popups riches : photos, téléphone cliquable (`tel:` sur mobile), réseaux sociaux, adresse → Google Maps
- Un même lieu peut avoir **plusieurs activités** avec des âges et prix différents (ex : parc avec ferme + aire de jeux)
- Responsive mobile avec sidebar coulissante

## 🧑‍🤝‍🧑 Contribuer un lieu

Pas besoin d'être développeur·se ! Édite simplement `data/places.json` sur GitHub et ouvre une pull request.

### Schéma d'un lieu

```json
{
  "id": "slug-unique-du-lieu",
  "name": "Nom du lieu",
  "description": "Petite phrase qui donne envie.",
  "address": "Adresse complète avec code postal et ville",
  "lat": 50.6292,
  "lng": 3.0573,
  "website": "https://example.com/",
  "phone": "+33320123456",
  "social": {
    "instagram": "https://www.instagram.com/...",
    "facebook": "https://www.facebook.com/..."
  },
  "reservation": false,
  "temporary": false,
  "dateStart": "2025-11-21",
  "dateEnd": "2025-12-30",
  "hours": {
    "mon": ["09:15-18:45"],
    "tue": ["09:15-18:45"],
    "wed": ["09:15-18:45"],
    "thu": ["09:15-18:45"],
    "fri": ["10:15-12:15", "14:00-18:30"],
    "sat": ["10:00-12:00", "14:15-18:45"],
    "sun": ["10:00-12:00", "14:00-18:30"]
  },
  "closedDates": ["2025-12-25", "2026-01-01"],
  "photos": [
    "https://url-vers-une-photo.jpg"
  ],
  "activities": [
    {
      "category": "sensoriel",
      "ageMin": 0,
      "ageMax": 6,
      "price": 12,
      "priceNote": "+2€ par adulte"
    }
  ]
}
```

### Champs

| Champ | Type | Obligatoire | Notes |
|---|---|---|---|
| `id` | string | oui | slug unique (lettres, chiffres, tirets) |
| `name` | string | oui | |
| `description` | string | non | 400 caractères max affichés |
| `address` | string | oui | déclenche un lien vers Google Maps |
| `lat`, `lng` | number | oui | coordonnées GPS (utilise [latlong.net](https://www.latlong.net/)) |
| `website` | string | non | `http(s)://` uniquement |
| `phone` | string | non | format international de préférence (`+33...`) |
| `social.instagram` / `social.facebook` | string | non | URL complète |
| `reservation` | boolean | non | `true` si une résa est obligatoire |
| `temporary` | boolean | non | pour les événements (marchés de Noël, festivals…) |
| `dateStart` / `dateEnd` | string | non | `YYYY-MM-DD` si `temporary: true` |
| `hours` | object | non | horaires d'ouverture par jour (voir ci-dessous) |
| `closedDates` | string[] | non | dates exceptionnelles fermées, format `YYYY-MM-DD` |
| `photos` | string[] | non | URLs `http(s)` publiquement accessibles |
| `activities` | object[] | oui | au moins une |

### Horaires d'ouverture

Format : un objet avec une clé par jour (`mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`), dont la valeur est un tableau de plages `"HH:MM-HH:MM"`.

- Tableau vide `[]` ou clé absente → **fermé** ce jour-là
- Plusieurs plages dans un jour pour gérer les pauses (ex : `["10:00-12:00", "14:15-18:45"]`)
- Les plages traversant minuit ne sont **pas** supportées : utilise `23:59` pour signifier "jusqu'à minuit"
- `closedDates` permet de marquer des fermetures ponctuelles (Noël, jours fériés...)

### Cas particuliers

Pour les lieux qui ne fonctionnent pas en ouverture continue :

| Champ | Usage |
|---|---|
| `bookingSlots` | Créneaux de réservation (début de session), même format que `hours` mais en `"HH:MM"` simples. Ex : `"sat": ["09:15", "11:45"]`. |
| `reservationDays` | Jours accessibles uniquement sur réservation (tableau de `mon/tue/.../sun`). |
| `hoursNote` | Note libre affichée sous la grille d'horaires (max 300 caractères). Pratique pour expliquer "horaires saisonniers", "réservation 48h à l'avance", etc. |

Un lieu peut combiner plusieurs de ces champs. Le badge du popup affichera automatiquement :
- 🟢 **Ouvert** si on est dans une plage `hours`
- 🎟️ **Créneaux disponibles** si le jour a des `bookingSlots`
- 📅 **Sur réservation** si le jour est dans `reservationDays`
- 🔴 **Fermé** sinon

### Activités

Chaque lieu peut avoir **plusieurs activités** (ex : un parc avec une ferme pédagogique ET une aire de jeux à des prix différents). Chaque activité a sa propre catégorie, tranche d'âge et prix.

| Champ | Notes |
|---|---|
| `category` | parmi : `sensoriel`, `animaux`, `voitures`, `nature`, `culture`, `jeux`, `sport`, `evenement` |
| `ageMin`, `ageMax` | en années (0 à 99) |
| `price` | en euros, `0` pour gratuit |
| `priceNote` | optionnel : précisions tarifaires |

### Ajouter une nouvelle catégorie

Édite `data/categories.json` et ajoute une entrée :

```json
{ "id": "mon-id", "label": "Mon libellé", "color": "#ff00aa", "icon": "🎨" }
```

## 🧪 Lancer en local

Le projet est 100% statique, donc **pas d'install npm**. Il faut juste un serveur HTTP local (les `fetch` sur `file://` sont bloqués par le navigateur).

Au choix, selon ce que tu as :

```bash
# Node (tu l'as déjà) - zéro install globale
npx serve .

# ou Python 3
python3 -m http.server 8080

# ou PHP
php -S localhost:8080
```

Puis ouvre `http://localhost:3000` (ou 8080).

## 📦 Déploiement GitHub Pages

1. Pousse sur `main`
2. Dans **Settings → Pages**, choisis **Deploy from branch** → `main` → `/ (root)`
3. Le workflow `.github/workflows/pages.yml` peut aussi faire le déploiement automatique.

## 🔒 Sécurité

Les données JSON sont publiques et modifiables par quiconque via PR : le code traite toutes les valeurs comme **non fiables** (pas d'`innerHTML`, URLs validées en `http(s)` uniquement, `rel="noopener noreferrer"` sur tous les liens externes). Merci de **ne pas inclure de données personnelles** dans les contributions (téléphones de particuliers, etc.) — uniquement les coordonnées **publiques et professionnelles** des lieux.

## 📜 Licence

MIT.
