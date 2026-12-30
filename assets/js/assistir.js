import {mountCine} from './cine.js?v=20261222-01';
const tabs = ['inicio', 'dorama', 'filme', 'serie', 'anime', 'infantil', 'tv'], tab = location.hash.slice(1);
mountCine(document.getElementById('cineRoot')).open(tabs.includes(tab) ? tab : 'inicio');

