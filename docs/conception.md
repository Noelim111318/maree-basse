# Conception de Marée basse

**Attention, ce document dévoile tout : l'histoire, les énigmes et la solution.**

## Idée
Un état commun à toute l'île : la marée (`s.tide`). Chaque lieu existe à marée basse et à marée haute, et la moitié des énigmes consiste à trouver laquelle des deux il faut. S'y ajoutent trois personnages dont les actions diffèrent, et une règle de magie : les sorts de Praline font le contraire de ce qu'elle chante.

## Ce qui s'est passé
Praline a chanté « Monte encore plus haut, belle lune ! ». La lune est donc tombée. La mer, qui la suit partout, est partie la chercher de l'autre côté du monde. La Mère Nacre cache la lune, épuisée par quatre milliards d'années sans un dimanche. Tous les gardiens ont le même problème : personne ne leur a demandé comment ils allaient.

## Solution
1. **Port.** Azénor donne la carte. Prendre couteau, moufle, théière, bocal, seau d'eau (puits). Couteau sur le casier, « Mes respects, Monseigneur ».
2. **Épave, marée basse.** Monseigneur creuse la bosse, pince le canon (roues). Roues et seau sur la baignoire : Praline arrive. Couteau sur les cordages (corde), page blanche dans le journal.
3. **Temple des Huit Avis.** Monseigneur pince les balanes, Praline chante « Ferme-toi bien, porte ! ». Moufle à Octave : cinq voix contre trois, première cloche, bouton de marée.
4. **Forêt.** Marée haute, Praline plonge attacher les algues avec la corde. Marée basse, Monseigneur creuse le sable (coquille), l'entrée est dégagée.
5. **Octave** pincé par Monseigneur, avec la coquille : encre.
6. **Falaise, marée haute.** Bocal dans la grotte : bocal lumineux, à poser sur le socle du **temple sans lumière**.
7. **Marché, marée haute.** Lumignon veut une nuit de congé écrite. Encre + page = contrat. Lumignon signe, puis Dame Lophie : deuxième cloche, lanterne d'écume.
8. **Lanterne** sur la paroi de la falaise : escalier d'argent.
9. **Falaise, marée basse.** Ventouse l'étoile de mer. **Épave, marée basse** : Ventouse sur le trou, Monseigneur coupe la chaîne. Marée haute : l'épave flotte et fait un pont.
10. **Épave, marée haute.** Praline plonge pour une sardine, à échanger contre une plume au macareux.
11. **Temple de la nacre.** Plume sur le bénitier : la lune.
12. **Marché.** Théière à Bernadette (casque), casque à Bernardo (conque).
13. **Port, marée haute.** Conque dans l'eau : « un peu plus mince chaque nuit ». Prévenir la lune : troisième cloche.
14. Praline prête sa baignoire, Monseigneur pousse la lune jusqu'au rocher.
15. **Rocher.** Les pierres dans l'ordre de la berceuse d'Azénor : poisson-lanterne, poulpe, coquillage. Praline chante « Reste ici, belle lune, ne monte surtout pas ! ».

## Garde-fous
- Aucun objet n'est perdu avant d'avoir servi ; aucun lieu ne retient le joueur (`retenu` ne fait qu'expliquer pourquoi il faut baisser l'eau).
- `tests/histoire.test.js` joue la solution, puis termine 400 parties commencées au hasard et vérifie qu'un objectif est toujours affiché.

## Dessin
`art.js` : chaque lieu est une pile de couches (`fond`, `eau`, `decor`, `objets`, `grands`, `anim`, `sol`, `poses`, `devant`). Celles qui ne bougent pas sont gardées en mémoire. `k` va de 0 (marée basse) à 1 (marée haute) et passe par toutes les valeurs quand l'eau monte.
