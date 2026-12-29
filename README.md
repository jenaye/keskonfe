# 🗺️ keskonfé

Carte interactive open-source des activités pour enfants dans les Hauts-de-France (et au-delà).

> **Le but :** aider les parents à trouver facilement des idées de sorties avec leurs enfants, en filtrant par âge, prix et type d'activité.

## Preview 

![](./img/preview.png)

## 🚀 Démo

https://jenaye.github.io/keskonfe/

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