import { ContentBlock, Course, Lesson } from '../types';

// Starter courses shipped with the app, written by hand. They show what a
// Blackmind course can hold, and they are free.
type Raw = [ContentBlock['type'], any, string?];
const lesson = (id: string, title: string, goal: string, blocks: Raw[]): Lesson => ({
  id, title, goal,
  content: blocks.map(([type, value, caption], i) => ({ id: `${id}-${i + 1}`, type, value, ...(caption ? { caption } : {}) })),
});
const overview = (level: string, objectives: string[], prerequisites: string[] = []): Raw => ['overview', { level, objectives, prerequisites }];
const quiz = (...questions: [string, string[], number, string][]): Raw =>
  ['quiz', { questions: questions.map(([question, options, correctAnswer, explanation]) => ({ question, options, correctAnswer, explanation })) }];

const course = (id: string, title: string, description: string, category: string, modules: [string, Lesson[]][]): Course => ({
  id, title, description, category, image: `art:${id}`, progress: 0, completed: [], author: 'Blackmind', language: 'fr', demo: true, allowRemix: true, published: true,
  modules: modules.map(([t, lessons], i) => ({ id: `${id}-m${i + 1}`, title: t, lessons })),
});

export const DEMO_COURSES: Course[] = [
  course('cosmos', 'Introduction à la cosmologie', 'De la Terre au bord de l’univers visible, sans une équation.', 'Sciences', [
    ['Regarder', [
      lesson('cosmos-1', 'Regarder loin, c’est regarder avant', 'Expliquer pourquoi un télescope montre le passé.', [
        overview('Débutant', ['Expliquer pourquoi regarder loin revient à regarder le passé', 'Décrire le Big Bang sans tomber dans l’image de l’explosion', 'Dire de quoi l’univers est fait, et ce qu’on ignore encore', 'Distinguer ce qui est établi de ce qui reste une hypothèse'], ['Aucun. La curiosité suffit']),
        ['text', `Sortez ce soir et cherchez une étoile. Le point que vous voyez n’est pas l’étoile telle qu’elle est maintenant. C’est un message parti il y a des années, parfois des siècles, et qui vient d’arriver dans votre œil. Il se peut que l’étoile ait changé depuis. Vous n’avez aucun moyen de le savoir ce soir.`],
        ['text', `## La lumière prend son temps

La lumière parcourt environ **300 000 kilomètres chaque seconde**. À notre échelle, c’est instantané : elle ferait sept fois et demie le tour de la Terre en une seconde. À l’échelle du ciel, c’est lent.

La lumière de la Lune met un peu plus d’une seconde à nous parvenir. Celle du Soleil, environ huit minutes. Si le Soleil s’éteignait à l’instant, vous auriez encore huit minutes de plein jour avant de vous en apercevoir.

C’est pour cela que les astronomes mesurent les distances en **années-lumière**. Malgré son nom, c’est une longueur : le chemin que fait la lumière en un an, soit près de 9 500 milliards de kilomètres.`],
        ['chart', { title: 'Le voyage de la lumière jusqu’à nous', unit: 'années', items: [{ label: 'Proxima du Centaure, l’étoile la plus proche après le Soleil', value: 4.2 }, { label: 'Sirius, la plus brillante de nos nuits', value: 8.6 }, { label: 'Véga', value: 25 }, { label: 'Aldébaran', value: 65 }], note: 'Valeurs arrondies. La lumière d’Aldébaran reçue ce soir est partie il y a environ 65 ans.' }],
        ['text', `## Un télescope est une machine à remonter le temps

Tirons la conséquence. Plus un objet est loin, plus sa lumière a voyagé longtemps, et plus l’image que nous recevons est ancienne. La galaxie d’Andromède, notre grande voisine, est à environ deux millions et demi d’années-lumière. L’image que nous en avons date d’avant l’apparition de notre espèce.

Les télescopes les plus puissants captent des galaxies dont la lumière a voyagé plus de **treize milliards d’années**. Elles nous apparaissent dans leur enfance, au moment où l’univers venait d’allumer ses premières étoiles.

Les astronomes ont donc une chance que les historiens n’ont pas : ils peuvent regarder le passé directement. Il leur suffit de regarder assez loin.`],
        ['widget', 'zoom'],
        ['insight', { kind: 'warning', title: 'Le piège : croire que tout date du même jour', content: `Une photo du ciel profond ressemble à une photo de famille. En réalité, chaque galaxie y est figée à une époque différente. C’est comme un album où un bébé, un adolescent et un vieillard poseraient côte à côte, alors qu’ils n’ont jamais vécu en même temps.` }],
        ['exercise', { title: 'Votre ciel, daté', instructions: `Choisissez trois objets : la Lune, une étoile du graphique et la galaxie d’Andromède. Pour chacun, complétez la phrase : « La lumière que je reçois est partie quand… » avec un événement de votre vie, de votre famille ou de l’histoire.`, solution: `Un exemple possible :

- **La Lune** : « quand j’ai commencé cette phrase », il y a un peu plus d’une seconde.
- **Véga** : « il y a environ vingt-cinq ans ». Cherchez ce que vous faisiez, ou ce que faisaient vos parents, à ce moment-là.
- **Andromède** : « quand les premiers représentants du genre humain apparaissaient en Afrique », il y a environ deux millions et demi d’années.` }],
        ['keypoints', { title: 'À retenir', points: ['La lumière voyage vite, mais pas instantanément.', 'Une année-lumière est une distance, pas une durée.', 'Plus on regarde loin dans l’espace, plus on voit une époque ancienne.'] }],
        quiz(
          ['Une galaxie se trouve à cent millions d’années-lumière. Que voyez-vous d’elle ?', ['Son état actuel, en plus petit', 'Son état d’il y a environ cent millions d’années', 'Son état futur', 'Rien, sa lumière est trop vieille'], 1, 'Sa lumière a mis environ cent millions d’années à venir. L’image a donc cet âge-là.'],
          ['Qu’est-ce qu’une année-lumière ?', ['La durée de vie d’une étoile', 'Un an vu depuis l’espace', 'La distance parcourue par la lumière en un an', 'La vitesse de la lumière'], 2, 'Le mot « année » trompe : c’est bien une longueur, près de 9 500 milliards de kilomètres.'],
        ),
      ]),
      lesson('cosmos-2', 'Le Big Bang n’est pas une explosion', 'Décrire l’expansion de l’espace avec une image juste.', [
        ['text', `Fermez les yeux et imaginez le Big Bang. Vous avez sans doute vu un point brillant éclater dans le noir, et des débris filer dans toutes les directions. Presque tout le monde voit cela. Et presque tout y est faux.`],
        ['text', `## Il n’y avait pas de « dehors »

Une bombe explose *quelque part*, dans un espace qui existe déjà, et ses éclats s’y dispersent. Le Big Bang, lui, n’a pas eu lieu quelque part. C’est **l’espace lui-même qui s’est étiré**, partout à la fois, il y a environ 13,8 milliards d’années.

Il n’y a donc pas de centre à chercher, ni de bord d’où observer la scène. L’endroit où vous êtes assis en faisait partie, comme la galaxie la plus lointaine que nous connaissions.`],
        ['widget', 'film'],
        ['text', `## Comment l’a-t-on découvert ?

Dans les années 1920, on savait déjà que la lumière de la plupart des galaxies est décalée vers le rouge. Edwin Hubble a comparé ce décalage à leur distance et trouvé une règle simple : **plus une galaxie est lointaine, plus elle semble s’éloigner vite**. Georges Lemaître était arrivé à la même idée par le calcul, deux ans plus tôt.

Pensez à une pâte à brioche pleine de raisins, posée au chaud. La pâte gonfle. Chaque raisin voit tous les autres s’éloigner, et les plus lointains s’éloignent le plus vite, parce qu’il y a davantage de pâte entre eux. Aucun raisin n’est au centre du mouvement. Aucun ne nage dans la pâte.`],
        ['image', 'fig:redshift', 'Pendant le voyage, l’espace s’étire et la lumière avec lui. Une onde étirée paraît plus rouge : c’est ce que l’on mesure.'],
        ['timeline', { title: 'Une histoire de 13,8 milliards d’années', items: [
          { date: 'Les premières minutes', title: 'Les premiers noyaux', text: 'L’univers est si chaud que protons et neutrons s’assemblent. L’hydrogène et l’hélium datent de là.' },
          { date: 'Vers 380 000 ans', title: 'La lumière se libère', text: 'Les atomes se forment et l’espace devient transparent. Cette première lumière nous parvient encore.' },
          { date: 'Quelques centaines de millions d’années', title: 'Les premières étoiles s’allument', text: 'Elles fabriquent les éléments plus lourds, dont le carbone et l’oxygène.' },
          { date: 'Il y a 4,6 milliards d’années', title: 'Le Soleil et la Terre', text: 'Ils naissent d’un nuage enrichi par des générations d’étoiles mortes.' },
        ] }],
        ['insight', { kind: 'example', title: 'La plus vieille image du monde', content: `En 1964, deux ingénieurs, Arno Penzias et Robert Wilson, cherchent à se débarrasser d’un bruit de fond dans leur antenne radio. Ils vérifient les câbles, chassent même des pigeons qui y nichaient. Le bruit reste, identique dans toutes les directions.

Ce n’était pas une panne. C’était la lumière libérée quand l’univers avait environ **380 000 ans**, refroidie et étirée par l’expansion. On l’appelle le *fond diffus cosmologique*. C’est l’une des preuves les plus solides du Big Bang.` }],
        ['exercise', { title: 'Fabriquez une expansion', instructions: `Prenez un élastique large, ou un ballon à peine gonflé. Dessinez cinq points espacés d’un centimètre. Étirez, puis mesurez la distance du premier point à chacun des autres. Recommencez en partant du troisième point. Que remarquez-vous ?`, solution: `Si l’élastique double de longueur, le voisin passe de 1 à 2 cm et le point suivant de 2 à 4 cm. **Le plus lointain s’est éloigné deux fois plus dans le même temps.** En partant du troisième point, on trouve la même règle : aucun point n’est spécial, chacun peut se croire au centre.` }],
        ['keypoints', { points: ['Le Big Bang est l’étirement de l’espace, pas une explosion dans l’espace.', 'L’expansion n’a pas de centre : chaque galaxie voit les autres s’éloigner.', 'Le fond diffus cosmologique est une lumière émise quand l’univers avait environ 380 000 ans.'] }],
        quiz(
          ['Où se trouvait le centre du Big Bang ?', ['Au milieu de notre galaxie', 'Nulle part : l’espace s’est étiré partout', 'Dans un trou noir géant', 'À 13,8 milliards d’années-lumière d’ici'], 1, 'L’expansion n’a pas de point de départ dans l’espace. Tous les endroits étaient concernés.'],
          ['Dans l’image de la brioche, que représente la pâte ?', ['La matière noire', 'Les galaxies', 'L’espace', 'La lumière'], 2, 'Les raisins sont les galaxies. La pâte qui gonfle entre eux est l’espace.'],
          ['Pourquoi la lumière des galaxies lointaines paraît-elle plus rouge ?', ['Elles sont plus chaudes', 'Leur lumière a été étirée pendant son voyage', 'Elles contiennent des étoiles rouges', 'Notre atmosphère la colore'], 1, 'L’espace s’étire et l’onde avec lui. Une longueur d’onde plus grande tire vers le rouge.'],
        ),
      ]),
    ]],
    ['Comprendre', [
      lesson('cosmos-3', 'La matière qu’on ne voit pas', 'Donner deux indices de l’existence de la matière noire.', [
        ['text', `Dans les années 1970, l’astronome Vera Rubin mesure la vitesse des étoiles au bord des galaxies. Elles devraient tourner lentement, comme Neptune qui se traîne loin du Soleil. Or elles filent presque aussi vite que celles du milieu. À cette allure, la galaxie devrait se disperser. Elle ne le fait pas.`],
        ['text', `## Quelque chose retient les étoiles

La gravité dépend de la masse. Si les étoiles du bord tournent vite sans s’échapper, c’est qu’une masse plus grande les retient. On additionne donc les étoiles, le gaz et la poussière. Le compte n’y est pas, et de loin.

Deux explications sont possibles : soit nos lois de la gravité se trompent à grande échelle, soit il existe une matière que nous ne voyons pas. La seconde piste explique le mieux l’ensemble des observations. On appelle cette matière **la matière noire**. Le nom est un peu malheureux : elle n’est pas sombre, elle est transparente. La lumière la traverse sans la remarquer.`],
        ['chart', { title: 'De quoi l’univers est fait aujourd’hui', unit: '%', items: [{ label: 'Énergie noire', value: 68 }, { label: 'Matière noire', value: 27 }, { label: 'Matière ordinaire, nous compris', value: 5 }], note: 'Proportions arrondies. Les étoiles ne représentent qu’une petite part des 5 %.' }],
        ['text', `## Un second indice : la lumière qui tourne

La masse courbe l’espace, et la lumière suit cette courbure. Un amas de galaxies agit donc comme une loupe : il déforme et multiplie l’image de ce qui se trouve derrière lui. En mesurant la déformation, on calcule la masse de la loupe.

Là encore, le résultat dépasse largement ce que l’on voit briller. Deux méthodes indépendantes, la rotation des galaxies et la déformation de la lumière, racontent **la même histoire**. C’est ce qui rend l’idée solide, même si personne n’a encore attrapé une particule de matière noire.`],
        ['compare', { title: 'Deux inconnues à ne pas confondre', left: { title: 'Matière noire', points: ['Elle attire : elle retient les galaxies', 'Elle se regroupe autour d’elles', 'On la devine depuis les années 1930'] }, right: { title: 'Énergie noire', points: ['Elle agit comme si elle écartait tout', 'Elle semble répartie partout de la même façon', 'On la suppose depuis 1998'] } }],
        ['insight', { kind: 'example', title: 'Trouver un objet invisible par ses effets', content: `L’idée n’est pas nouvelle. Au XIXe siècle, Uranus ne suit pas tout à fait la route prévue. Urbain Le Verrier suppose qu’une planète inconnue la tire, calcule sa position et l’envoie par lettre à l’observatoire de Berlin. En 1846, Neptune est trouvée **dès le premier soir**, à moins d’un degré de l’endroit annoncé.

La méthode a aussi échoué une fois : pour expliquer Mercure, Le Verrier a imaginé une planète nommée Vulcain. Elle n’existait pas. C’est la théorie de la gravité qu’il fallait changer, et Einstein l’a fait. Les deux issues restent donc possibles.` }],
        ['cards', { title: 'Vérifiez vos mots', cards: [{ front: 'Matière ordinaire', back: 'Celle des atomes : étoiles, planètes, gaz, vous.' }, { front: 'Matière noire', back: 'Une matière invisible, connue par son effet de gravité.' }, { front: 'Énergie noire', back: 'Le nom donné à ce qui fait accélérer l’expansion.' }, { front: 'Lentille gravitationnelle', back: 'Une masse qui courbe la lumière et déforme ce qu’il y a derrière.' }] }],
        ['exercise', { title: 'Jouez l’avocat du doute', instructions: `Un ami vous dit : « La matière noire, c’est une rustine inventée pour sauver les calculs. » Répondez en trois phrases : ce qu’il a raison de souligner, l’indice qui vous convainc le plus, et ce qui pourrait vous faire changer d’avis.`, solution: `Une réponse possible : « Tu as raison, personne n’a encore détecté directement une particule de matière noire. Mais deux mesures très différentes, la vitesse des étoiles et la déformation de la lumière, donnent la même masse manquante. Si une nouvelle théorie de la gravité expliquait les deux aussi bien, sans matière cachée, je changerais d’avis. »` }],
        ['keypoints', { points: ['Les étoiles au bord des galaxies tournent trop vite pour la seule matière visible.', 'La lumière déformée par les amas confirme cette masse manquante.', 'La matière ordinaire ne compte que pour environ 5 % du contenu de l’univers.'] }],
        quiz(
          ['Comment sait-on que la matière noire existe probablement ?', ['On l’a photographiée', 'Par son effet de gravité sur ce qui brille', 'Elle émet une lumière très faible', 'On en a rapporté sur Terre'], 1, 'On ne la voit pas. On mesure ce qu’elle fait aux étoiles et à la lumière.'],
          ['Quelle est la différence avec l’énergie noire ?', ['Ce sont deux noms de la même chose', 'La matière noire attire, l’énergie noire fait accélérer l’expansion', 'L’énergie noire est plus sombre', 'La matière noire est plus abondante'], 1, 'Leurs effets sont presque opposés. Seul leur nom se ressemble.'],
        ),
      ]),
      lesson('cosmos-4', 'Et après ?', 'Présenter les scénarios possibles et leur degré de certitude.', [
        ['text', `En 1998, deux équipes rivales mesurent la même chose : à quel point l’expansion de l’univers ralentit. Tout le monde attend un ralentissement, puisque la gravité retient la matière. Les deux équipes trouvent le contraire. L’expansion **accélère**.`],
        ['text', `## Des bougies au fond du ciel

Pour le découvrir, elles ont observé des supernovas d’un type particulier, des étoiles qui explosent avec un éclat presque toujours semblable. Si vous connaissez la puissance d’une ampoule, son éclat apparent vous donne sa distance. Ces supernovas servent d’ampoules de référence.

Or les plus lointaines étaient moins brillantes que prévu, donc plus loin que prévu. L’espace s’était étiré davantage. La découverte a valu le prix Nobel de physique 2011 à Saul Perlmutter, Brian Schmidt et Adam Riess.`],
        ['steps', { title: 'Comment on arrive à cette conclusion', steps: [
          { title: 'Repérer une supernova lointaine', text: 'On compare des images du même coin de ciel, prises à quelques semaines d’intervalle.' },
          { title: 'Mesurer son éclat apparent', text: 'Comme son éclat réel est connu, on en déduit la distance.' },
          { title: 'Mesurer son décalage vers le rouge', text: 'Il indique de combien l’espace s’est étiré pendant le voyage de la lumière.' },
          { title: 'Comparer avec les supernovas proches', text: 'On reconstitue l’expansion à différentes époques. Elle accélère depuis plusieurs milliards d’années.' },
        ] }],
        ['text', `## Le scénario le plus étudié

Si l’accélération continue au même rythme, les galaxies lointaines finiront par s’éloigner trop vite pour que leur nouvelle lumière nous atteigne. Elles disparaîtront peu à peu de notre ciel. Les étoiles consommeront leur gaz, puis s’éteindront. L’univers deviendrait vaste, froid et sombre. On parle de **grand gel**.

Rien d’inquiétant pour nous : il s’agit de durées incomparablement plus longues que l’âge actuel de l’univers. Et notre voisinage résiste. La gravité garde ensemble la Voie lactée et ses proches, dont Andromède.`],
        ['insight', { kind: 'warning', title: 'Une prévision n’est pas une certitude', content: `Tout dépend de l’énergie noire, dont personne ne connaît la nature. Si elle change avec le temps, l’avenir change aussi. Des relevés récents de millions de galaxies cherchent justement à savoir si elle est constante. La question reste ouverte.` }],
        ['compare', { title: 'Ce qu’on sait, ce qu’on suppose', left: { title: 'Bien établi', points: ['L’univers est en expansion', 'Il a environ 13,8 milliards d’années', 'L’expansion accélère, d’après plusieurs types de mesures'] }, right: { title: 'Encore ouvert', points: ['La nature de l’énergie noire', 'La nature de la matière noire', 'La taille de l’univers entier, au-delà de ce qu’on peut voir'] } }],
        ['exercise', { title: 'Racontez tout en deux minutes', instructions: `Expliquez l’histoire de l’univers à quelqu’un qui n’a jamais suivi de cours de sciences. Quatre phrases : le début, une preuve, ce qu’on ne voit pas, l’avenir. Dites clairement où s’arrête ce que l’on sait.`, solution: `Un exemple : « Il y a environ 13,8 milliards d’années, tout l’espace était très chaud et très dense, puis il s’est étiré. On le sait parce que les galaxies s’éloignent les unes des autres, et parce qu’on capte encore la première lumière. L’essentiel de ce qui remplit l’univers est invisible, on le connaît seulement par ses effets. L’expansion accélère, donc le ciel lointain devrait se vider, mais on ignore encore ce qui la pousse. »` }],
        ['keypoints', { points: ['Des supernovas lointaines ont montré en 1998 que l’expansion accélère.', 'Le grand gel est le scénario le plus étudié, pas une certitude.', 'La nature de l’énergie noire reste une question ouverte.'] }],
        quiz(
          ['Que fait l’expansion de l’univers aujourd’hui ?', ['Elle ralentit', 'Elle s’est arrêtée', 'Elle accélère', 'Elle s’inverse'], 2, 'Les supernovas lointaines l’ont montré en 1998, et d’autres mesures l’ont confirmé.'],
          ['Pourquoi ces supernovas sont-elles si utiles ?', ['Elles sont très proches', 'Leur éclat réel est presque toujours semblable', 'Elles durent des siècles', 'Elles ne bougent pas'], 1, 'Un éclat réel connu, comparé à l’éclat vu, donne la distance.'],
          ['Quelle phrase est la plus juste ?', ['L’univers finira dans le froid, c’est prouvé', 'On ne peut rien dire de l’avenir', 'Le grand gel est probable si l’énergie noire reste constante', 'L’univers va exploser'], 2, 'La prévision dépend d’une hypothèse, et cette hypothèse est encore testée.'],
        ),
      ]),
    ]],
  ]),

  course('photo', 'Photographier la lumière du soir', 'Une heure par jour, la lumière fait la moitié du travail.', 'Création', [
    ['La lumière d’abord', [
      lesson('photo-1', 'L’heure dorée', 'Prévoir et reconnaître la bonne lumière.', [
        overview('Débutant', ['Prévoir l’heure et l’endroit d’une belle lumière', 'Garder du détail dans un ciel de coucher de soleil', 'Construire une image avec les ombres'], ['Un appareil photo ou un téléphone']),
        ['text', `Photographiez la même façade à midi, puis une heure avant le coucher du soleil. Même mur, même appareil, même cadrage. Sur la première, un mur. Sur la seconde, du relief, de la matière, une envie d’y aller. La seule chose qui a changé, c’est la hauteur du soleil.`],
        ['text', `## Pourquoi la lumière devient chaude

Quand le soleil est haut, sa lumière traverse l’atmosphère par le chemin le plus court. Quand il est bas, elle la traverse **en biais**, et parcourt beaucoup plus d’air. En route, les molécules de l’air dispersent surtout le bleu. Ce qui arrive jusqu’à vous est plus jaune, puis orange, puis rouge.

Elle devient aussi plus douce. Une partie de la lumière vient du ciel entier au lieu de venir d’un seul point, ce qui éclaircit les ombres et adoucit les visages.`],
        ['image', 'fig:lumiere', 'Le soir, la lumière traverse bien plus d’atmosphère qu’à midi. Le bleu se perd en route.'],
        ['compare', { title: 'Midi ou fin de journée', left: { title: 'Soleil haut', points: ['Ombres courtes et dures sous les yeux et le nez', 'Couleurs un peu délavées', 'Peu de relief sur les murs et les paysages'] }, right: { title: 'Soleil bas', points: ['Ombres longues qui dessinent les formes', 'Couleurs chaudes', 'Chaque pierre, chaque pli ressort'] } }],
        ['text', `## Se préparer, parce que tout va vite

On appelle *heure dorée* le moment qui suit le lever et celui qui précède le coucher du soleil. Le mot « heure » est approximatif. Près de l’équateur, cela dure bien moins longtemps, le soleil descendant presque à la verticale. En été, sous des latitudes nordiques, cela peut durer toute la soirée.

Arrivez **quarante minutes avant**. Marchez, repérez deux ou trois cadrages, et attendez. Ceux qui arrivent à l’heure passent les meilleures minutes à chercher leur place.`],
        ['steps', { title: 'Votre soirée, minute par minute', steps: [
          { title: 'La veille', text: 'Notez l’heure du coucher et la direction du soleil avec une application météo ou d’éphéméride.' },
          { title: '40 minutes avant', text: 'Repérez. Cherchez ce que la lumière va toucher : un mur, des arbres, un visage près d’une fenêtre.' },
          { title: '20 minutes avant', text: 'Photographiez avec le soleil de côté. C’est là que le relief est le plus fort.' },
          { title: 'Au coucher', text: 'Retournez-vous. Le ciel opposé au soleil prend souvent les roses les plus délicats.' },
          { title: '20 minutes après', text: 'Restez. L’heure bleue commence, et les lumières de la ville s’équilibrent avec le ciel.' },
        ] }],
        ['insight', { kind: 'warning', title: 'L’erreur courante : partir trop tôt', content: 'Beaucoup rangent leur appareil quand le soleil disparaît. Or, si des nuages hauts traînent, ils s’éclairent **par en dessous** dans les minutes qui suivent. C’est souvent le plus beau moment.' }],
        ['exercise', { title: 'Trois photos, un seul sujet', instructions: 'Choisissez un sujet immobile près de chez vous : une porte, un arbre, une chaise. Photographiez-le le midi, une heure avant le coucher, puis quinze minutes après. Gardez exactement la même place. Notez une différence entre chaque image.', solution: `Regardez trois choses dans l’ordre :

1. **La couleur** : neutre, puis chaude, puis bleutée.
2. **Les ombres** : courtes et nettes, puis longues, puis presque absentes.
3. **La matière** : c’est sur la deuxième que la surface paraît la plus palpable, grâce à la lumière qui l’effleure.` }],
        ['keypoints', { points: ['Un soleil bas donne une lumière chaude, car elle traverse plus d’air.', 'La lumière de côté révèle le relief.', 'On arrive quarante minutes avant et on reste vingt minutes après.'] }],
        quiz(
          ['Pourquoi la lumière est-elle plus orange le soir ?', ['Le soleil refroidit', 'Elle traverse plus d’atmosphère, qui disperse le bleu', 'L’appareil change ses couleurs', 'Le sol la colore'], 1, 'Un trajet plus long dans l’air fait perdre davantage de bleu.'],
          ['Vous voulez montrer la texture d’un mur. Où placer le soleil ?', ['Derrière vous', 'De côté, au ras du mur', 'Juste au-dessus', 'Peu importe'], 1, 'Une lumière rasante crée une petite ombre derrière chaque aspérité.'],
        ),
      ]),
      lesson('photo-2', 'Exposer pour le ciel', 'Garder les couleurs d’un ciel de coucher de soleil.', [
        ['text', `Vous avez vu un ciel en feu. Sur l’écran, il est blanc. L’appareil n’est pas en panne : il a fait exactement ce qu’on lui a demandé, sauver le sol, qui était dans l’ombre. À vous de lui dire ce qui compte.`],
        ['text', `## L’appareil ne voit pas comme vous

Votre œil s’adapte en permanence. Il passe du nuage brillant au sol sombre et votre cerveau assemble le tout. Un capteur, lui, enregistre une seule exposition pour toute l’image. Si l’écart entre le clair et le sombre est trop grand, il faut choisir.

Quand une zone reçoit trop de lumière, elle devient blanche et **ne contient plus aucune information**. On dit qu’elle est brûlée. Aucun logiciel ne peut y retrouver un nuage. Une zone sombre garde souvent du détail, qu’on peut éclaircir ensuite. D’où la règle du soir : *on protège le ciel, on remonte le sol*.`],
        ['steps', { title: 'Avec un téléphone', steps: [
          { title: 'Touchez le ciel, pas le sol', text: 'Visez la partie claire **à côté** du soleil. L’image s’assombrit et les couleurs reviennent.' },
          { title: 'Verrouillez', text: 'Sur la plupart des téléphones, un appui long bloque la mise au point et l’exposition.' },
          { title: 'Baissez encore un peu', text: 'Glissez le petit soleil vers le bas jusqu’à ce que les nuages aient de la matière.' },
          { title: 'Éclaircissez ensuite', text: 'Dans la retouche, montez les ombres doucement. Arrêtez-vous avant que le sol ne devienne gris.' },
        ] }],
        ['text', `## Avec un appareil à réglages

Utilisez la **correction d’exposition**, la touche marquée +/−. Descendez à −1, regardez, puis à −2 si le ciel reste pâle. Affichez l’histogramme : si la courbe s’écrase contre le bord droit, des zones sont brûlées.

Photographiez en RAW si vous le pouvez. Le fichier garde bien plus de nuances dans les ombres qu’un JPEG, et vous laisse décider plus tard.`],
        ['insight', { kind: 'example', title: 'Une scène, trois choix', content: `Une amie se tient devant un coucher de soleil.

- **Exposer pour son visage** : elle est nette et lumineuse, le ciel est blanc.
- **Exposer pour le ciel** : les couleurs sont là, elle devient une silhouette noire. Très beau si sa posture est lisible.
- **Exposer pour le ciel et éclairer le visage** avec une fenêtre, un mur clair ou un flash doux : les deux existent.

Aucun choix n’est faux. L’erreur est de laisser l’appareil décider sans le savoir.` }],
        ['exercise', { title: 'Trouvez votre limite', instructions: 'Ce soir, prenez la même photo du ciel cinq fois, en baissant l’exposition d’un cran à chaque fois. Ouvrez ensuite les images et éclaircissez les ombres de la plus sombre.', solution: 'Vous devriez trouver une image où le ciel est riche et le sol encore récupérable, souvent entre −1 et −2. Sur les plus sombres, éclaircir fait apparaître du **bruit**, des petits points colorés : c’est le signe que vous êtes allé trop loin.' }],
        ['keypoints', { points: ['Un blanc brûlé ne se récupère pas. Une ombre, souvent oui.', 'On règle l’exposition sur le ciel, puis on éclaircit le sol.', 'La silhouette est un choix, pas un accident.'] }],
        quiz(
          ['Sur quoi régler l’exposition au coucher du soleil ?', ['Le ciel', 'L’ombre la plus sombre', 'Le sol', 'Le soleil lui-même'], 0, 'Un ciel brûlé ne se récupère pas, alors que les ombres gardent souvent du détail.'],
          ['Votre histogramme est écrasé contre le bord droit. Que faire ?', ['Augmenter l’exposition', 'Baisser l’exposition', 'Changer d’objectif', 'Rien, c’est parfait'], 1, 'Le bord droit correspond aux blancs. Une courbe écrasée y signale des zones brûlées.'],
        ),
      ]),
      lesson('photo-3', 'Composer avec les ombres', 'Construire une image où l’ombre guide le regard.', [
        ['text', `Regardez une photo que vous aimez et cherchez sa partie la plus sombre. Il y a de bonnes chances qu’elle vous ait conduit jusqu’au sujet sans que vous vous en rendiez compte. Une ombre n’est pas un manque de lumière. C’est une forme, et elle se place comme le reste.`],
        ['text', `## L’ombre comme ligne

L’œil suit les lignes. Une route, une rambarde, un quai mènent quelque part. Le soir, un poteau de deux mètres peut projeter une ombre de dix mètres : vous avez une ligne là où il n’y avait que du sol.

Placez-vous pour que cette ligne **parte d’un coin et arrive au sujet**. Un pas de côté suffit souvent. Si l’ombre sort du cadre sans rien toucher, elle emmène le regard dehors.`],
        ['text', `## L’ombre comme silence

Une grande zone sombre et calme fait ressortir ce qui est éclairé. Un passant dans un rayon de lumière, entouré d’ombre, se voit immédiatement. Le même passant dans une rue entièrement claire se perd parmi les vitrines.

Pour l’obtenir, exposez pour la partie éclairée, comme dans la leçon précédente, et laissez le reste s’éteindre. N’essayez pas de tout montrer. Une image gagne souvent à **cacher la moitié de la scène**.`],
        ['cards', { title: 'Quatre façons d’utiliser une ombre', cards: [{ front: 'La flèche', back: 'Elle part d’un bord et pointe vers le sujet.' }, { front: 'Le double', back: 'L’ombre raconte la scène mieux que l’objet. Cadrez-la seule.' }, { front: 'Le rythme', back: 'Barrières, colonnes, volets : la répétition crée un motif.' }, { front: 'Le cadre', back: 'Une porte ou une arche sombre entoure la partie claire.' }] }],
        ['insight', { kind: 'idea', title: 'Plissez les yeux', content: 'Avant de déclencher, plissez les yeux jusqu’à ne plus voir que des masses claires et sombres. Si l’image tient encore, elle tiendra en photo. Si tout se mélange, déplacez-vous.' }],
        ['exercise', { title: 'La photo sans sujet', instructions: 'Prenez une photo où l’ombre est le sujet principal : rien d’autre à regarder. Montrez-la à quelqu’un et demandez-lui ce qu’il voit en premier.', solution: 'La photo fonctionne si la personne nomme l’ombre, ou l’objet qu’elle représente, avant le décor. Sinon, essayez dans cet ordre : vous rapprocher, choisir un sol uni, puis supprimer ce qui brille dans les coins.' }],
        ['keypoints', { points: ['Une ombre longue est une ligne : faites-la arriver au sujet.', 'Une zone sombre et calme met en valeur ce qui est éclairé.', 'Plisser les yeux montre les masses avant les détails.'] }],
        quiz(
          ['Une ombre traverse votre image et sort du cadre. Quel est le risque ?', ['La photo sera floue', 'Le regard sort avec elle', 'Les couleurs changent', 'Aucun'], 1, 'L’œil suit les lignes. Faites-la arriver quelque part.'],
          ['Pourquoi plisser les yeux avant de déclencher ?', ['Pour protéger ses yeux', 'Pour voir les masses claires et sombres', 'Pour régler la netteté', 'Pour juger les couleurs'], 1, 'Les détails disparaissent et la structure de l’image apparaît.'],
          ['Vous voulez isoler un passant éclairé dans une rue. Que faites-vous ?', ['Éclaircir toute la rue', 'Exposer pour le passant et laisser le reste sombre', 'Utiliser un flash', 'Attendre midi'], 1, 'Le contraste entre la lumière et l’ombre désigne le sujet tout seul.'],
        ),
      ]),
    ]],
  ]),

  course('python', 'Python, premiers pas', 'Écrire un petit programme utile dès la première leçon.', 'Technique', [
    ['Écrire, retenir, répéter', [
      lesson('python-1', 'Dire bonjour', 'Écrire et lancer un premier programme.', [
        overview('Débutant complet', ['Écrire et lancer un programme', 'Garder des informations dans des variables', 'Répéter une action avec une boucle', 'Lire un message d’erreur sans paniquer'], ['Un ordinateur avec un navigateur']),
        ['text', `Un ordinateur ne devine rien. Il suit des consignes, une par une, dans l’ordre, sans jamais se plaindre ni prendre d’initiative. Programmer, c’est écrire ces consignes. Voici la première, et vous pouvez la lancer dans la minute.`],
        ['text', `## Votre première consigne

\`\`\`python
print("Bonjour")
\`\`\`

\`print\` veut dire « affiche ». Ce qui est entre parenthèses est ce qu’il faut afficher. Les guillemets disent à Python : *ceci est du texte, ne cherche pas à le comprendre*.

Pour l’essayer sans rien installer, ouvrez un éditeur Python en ligne dans votre navigateur, collez la ligne et appuyez sur le bouton d’exécution. Le mot Bonjour apparaît. Vous avez écrit un programme.`],
        ['steps', { title: 'Ce qui se passe quand vous lancez', steps: [
          { title: 'Python lit la première ligne', text: 'Il commence toujours en haut.' },
          { title: 'Il reconnaît print', text: 'C’est une **fonction** : une action qui a un nom.' },
          { title: 'Il lui donne le texte', text: 'La fonction reçoit ce qui est entre parenthèses.' },
          { title: 'Il passe à la ligne suivante', text: 'S’il n’y en a plus, le programme s’arrête.' },
        ] }],
        ['text', `## Demander quelque chose

Un programme peut aussi poser une question et attendre la réponse :

\`\`\`python
nom = input("Comment vous appelez-vous ? ")
print("Bonjour", nom)
\`\`\`

\`input\` affiche la question, attend que l’on tape une réponse, puis la rend au programme. On la range sous le nom \`nom\` pour s’en servir à la ligne suivante. La prochaine leçon explique ce rangement.`],
        ['insight', { kind: 'warning', title: 'Les erreurs sont des indications', content: `Oubliez un guillemet et Python répond quelque chose comme :

\`\`\`
SyntaxError: unterminated string literal
\`\`\`

En clair : « ce texte n’est jamais refermé ». Lisez d’abord **la dernière ligne** du message, puis le numéro de ligne indiqué. L’erreur se trouve là, ou juste au-dessus.` }],
        ['exercise', { title: 'Une carte de visite', instructions: 'Écrivez un programme qui demande un prénom et une ville, puis affiche une phrase du type : « Inès habite à Lyon. »', solution: `\`\`\`python
prenom = input("Votre prénom ? ")
ville = input("Votre ville ? ")
print(prenom, "habite à", ville + ".")
\`\`\`

Le signe \`+\` colle le point à la ville. Avec une virgule, \`print\` aurait ajouté une espace avant le point.` }],
        ['keypoints', { points: ['Python exécute les lignes de haut en bas.', 'print affiche, input pose une question.', 'Le texte se met entre guillemets.', 'Un message d’erreur se lit en commençant par la fin.'] }],
        quiz(
          ['Que fait cette ligne : print("2 + 2") ?', ['Elle affiche 4', 'Elle affiche 2 + 2', 'Elle provoque une erreur', 'Elle n’affiche rien'], 1, 'Entre guillemets, c’est du texte. Python l’affiche tel quel, sans calculer.'],
          ['Vous avez un message d’erreur de dix lignes. Où regarder d’abord ?', ['La première ligne', 'La dernière ligne', 'Le milieu', 'Nulle part, on recommence'], 1, 'La dernière ligne nomme l’erreur. Le numéro de ligne vous dit où chercher.'],
        ),
      ]),
      lesson('python-2', 'Retenir une valeur', 'Utiliser des variables et reconnaître leurs types.', [
        ['text', `Vous préparez un budget de vacances. Le prix du train apparaît à cinq endroits dans votre calcul, et il vient de changer. Allez-vous corriger cinq fois ? Une variable vous évite cela : on écrit la valeur une fois, on lui donne un nom, et on utilise le nom partout.`],
        ['text', `## Une étiquette sur une valeur

\`\`\`python
train = 84
hotel = 62
nuits = 3

total = train + hotel * nuits
print("Total :", total, "euros")
\`\`\`

Le programme affiche \`Total : 270 euros\`. Le signe \`=\` ne veut pas dire « est égal à » comme en maths. Il veut dire **« prends la valeur de droite et colle-lui l’étiquette de gauche »**. Si le train passe à 90, vous changez une ligne et tout le reste suit.`],
        ['compare', { title: 'Bien nommer', left: { title: 'À éviter', points: ['x = 62', 'a1 = 3', 'prixDuTrucAPayer = 84'] }, right: { title: 'Mieux', points: ['prix_nuit = 62', 'nuits = 3', 'train = 84'] } }],
        ['text', `## Du texte ou un nombre ?

Python distingue plusieurs **types** de valeurs. Les trois premiers à connaître :

| Type | Exemple | Pour |
|---|---|---|
| \`int\` | \`3\` | compter |
| \`float\` | \`19.99\` | mesurer, payer |
| \`str\` | \`"Lyon"\` | écrire du texte |

Notez le point dans \`19.99\` : Python écrit les décimales à l’anglaise.

Un piège attend tout le monde : \`input\` rend **toujours du texte**, même si l’on tape un nombre. Pour calculer, il faut convertir.`],
        ['insight', { kind: 'example', title: 'Le bug de l’âge', content: `\`\`\`python
age = input("Votre âge ? ")
print(age + 1)
\`\`\`

On tape 30 et Python refuse : il ne sait pas ajouter le texte \`"30"\` et le nombre \`1\`. La correction tient en un mot :

\`\`\`python
age = int(input("Votre âge ? "))
print("L'an prochain :", age + 1)
\`\`\`

\`int(...)\` transforme le texte en nombre entier. Le programme affiche 31.` }],
        ['cards', { title: 'Devinez le type', cards: [{ front: '"12"', back: 'Du texte (str), à cause des guillemets.' }, { front: '12', back: 'Un entier (int).' }, { front: '12.0', back: 'Un nombre à virgule (float), même si la partie décimale est nulle.' }, { front: 'input(...)', back: 'Toujours du texte (str), à convertir si besoin.' }] }],
        ['exercise', { title: 'L’addition au restaurant', instructions: 'Demandez le montant de l’addition et le nombre de personnes, puis affichez la part de chacun. Pensez aux centimes.', solution: `\`\`\`python
addition = float(input("Montant ? "))
personnes = int(input("Combien êtes-vous ? "))
part = addition / personnes
print("Chacun paie", round(part, 2), "euros")
\`\`\`

On utilise \`float\` pour les centimes et \`int\` pour les personnes. \`round(part, 2)\` garde deux chiffres après la virgule.` }],
        ['keypoints', { points: ['Une variable donne un nom à une valeur pour la réutiliser.', 'Le signe = range la valeur de droite sous le nom de gauche.', 'input rend du texte : on convertit avec int ou float pour calculer.'] }],
        quiz(
          ['Après prix = 10 puis prix = 12, que vaut prix ?', ['10', '12', '22', 'Une erreur'], 1, 'L’étiquette est déplacée sur la nouvelle valeur. L’ancienne est oubliée.'],
          ['Que donne "3" + "4" en Python ?', ['7', '"34"', 'Une erreur', '12'], 1, 'Ce sont deux textes. Le signe + les met bout à bout.'],
          ['Quel nom décrit le mieux le prix d’une nuit ?', ['p', 'prix_nuit', 'variable2', 'n'], 1, 'Un bon nom évite d’avoir à deviner, surtout trois mois plus tard.'],
        ),
      ]),
      lesson('python-3', 'Répéter sans s’ennuyer', 'Parcourir une liste avec une boucle for.', [
        ['text', `Envoyer un message à trois amis à la main, c’est rapide. À trois cents clients, non. Pour un programme, la différence est nulle. Répéter est ce que l’ordinateur fait de mieux, et il ne fait pas de faute au deux cent quarantième.`],
        ['text', `## Une liste, puis une boucle

\`\`\`python
courses = ["Pain", "Lait", "Café"]

for article in courses:
    print("Acheter :", article)
\`\`\`

Les crochets créent une **liste**, plusieurs valeurs rangées dans l’ordre. La ligne \`for\` se lit presque en français : *pour chaque article dans courses*. À chaque tour, l’étiquette \`article\` passe à la valeur suivante.

Les quatre espaces au début de la troisième ligne sont obligatoires. Cette **indentation** dit à Python ce qui se trouve dans la boucle.`],
        ['image', 'fig:boucle', 'La boucle prend chaque élément de la liste, dans l’ordre, et refait la même action.'],
        ['text', `## Compter et choisir en route

Une boucle devient utile quand on y calcule quelque chose. Ici, on additionne des dépenses et on signale les grosses :

\`\`\`python
depenses = [12, 48, 7, 95]
total = 0

for montant in depenses:
    total = total + montant
    if montant > 40:
        print("À vérifier :", montant)

print("Total :", total)
\`\`\`

\`if\` veut dire « si ». Le programme affiche \`À vérifier : 48\`, \`À vérifier : 95\`, puis \`Total : 162\`. La dernière ligne n’est pas décalée : elle ne s’exécute qu’une fois, après la boucle.`],
        ['steps', { title: 'Suivre le total, tour par tour', steps: [{ title: 'Départ : total vaut 0', text: 'On part de zéro **avant** la boucle.' }, { title: 'Premier tour : 0 + 12 = 12', text: '12 n’est pas plus grand que 40, rien ne s’affiche.' }, { title: 'Deuxième tour : 12 + 48 = 60', text: '48 dépasse 40 : le programme le signale.' }, { title: 'Troisième tour : 60 + 7 = 67', text: 'Rien à signaler.' }, { title: 'Dernier tour : 67 + 95 = 162', text: '95 est signalé, la boucle se termine.' }] }],
        ['insight', { kind: 'warning', title: 'L’erreur classique', content: 'Si vous écrivez `total = 0` **à l’intérieur** de la boucle, il est remis à zéro à chaque tour. Le programme ne plante pas, il donne juste un résultat faux : 95. Ce sont les erreurs les plus sournoises, d’où l’intérêt de suivre les tours à la main sur un petit exemple.' }],
        ['exercise', { title: 'Le programme utile', instructions: 'Vous avez les notes [14, 9, 17, 11]. Écrivez un programme qui affiche la moyenne, puis chaque note inférieure à 10.', solution: `\`\`\`python
notes = [14, 9, 17, 11]
somme = 0

for note in notes:
    somme = somme + note
    if note < 10:
        print("Sous 10 :", note)

print("Moyenne :", somme / len(notes))
\`\`\`

\`len(notes)\` donne le nombre d’éléments. Le programme affiche \`Sous 10 : 9\` puis \`Moyenne : 12.75\`.` }],
        ['keypoints', { points: ['Une liste range plusieurs valeurs dans l’ordre.', 'for répète un bloc pour chaque élément.', 'L’indentation décide de ce qui est dans la boucle.', 'Un compteur se prépare avant la boucle, jamais dedans.'] }],
        quiz(
          ['À quoi sert une boucle for ?', ['À stocker un texte', 'À répéter un bloc pour chaque élément', 'À fermer le programme', 'À corriger les erreurs'], 1, 'Elle parcourt la liste et refait la même action à chaque tour.'],
          ['Combien de fois s’exécute une ligne non décalée placée après la boucle ?', ['Une fois', 'Une fois par élément', 'Jamais', 'Deux fois'], 0, 'Sans décalage, elle est hors de la boucle : elle passe une seule fois, à la fin.'],
          ['Votre total est faux et vaut toujours le dernier élément. Que soupçonner ?', ['La liste est vide', 'Le compteur est remis à zéro dans la boucle', 'print est mal écrit', 'Il manque des guillemets'], 1, 'S’il repart de zéro à chaque tour, il ne garde que le dernier montant.'],
        ),
      ]),
    ]],
  ]),

  course('nego', 'Négocier sans se fâcher', 'Préparer, écouter, proposer. Dans cet ordre.', 'Travail', [
    ['Avant, pendant, conclure', [
      lesson('nego-1', 'Savoir où s’arrêter', 'Définir son plan de repli et sa limite avant de discuter.', [
        overview('Tous niveaux', ['Fixer sa limite avant de discuter', 'Trouver le besoin caché derrière une demande', 'Formuler une offre claire et facile à accepter']),
        ['text', `Deux personnes demandent la même augmentation. La première a une autre offre dans la poche, la seconde n’a rien préparé. Avant même le premier mot, elles ne négocient pas la même chose. L’une peut dire non. L’autre espère un oui.`],
        ['text', `## Votre vrai pouvoir est votre plan B

Demandez-vous : *si nous ne trouvons pas d’accord, que vais-je faire ?* La meilleure réponse à cette question est votre **plan de repli**. Dans leur livre *Comment réussir une négociation*, Roger Fisher et William Ury l’appellent la BATNA, pour « meilleure solution de rechange à un accord négocié ».

Ce plan vous sert de mètre. Une proposition meilleure que lui mérite réflexion. Une proposition moins bonne se refuse, calmement, sans avoir à se justifier longtemps. Celui qui n’a pas de plan B confond souvent « accord » et « bon accord ».`],
        ['steps', { title: 'Préparer en dix minutes', steps: [
          { title: 'Écrivez ce que vous ferez sans accord', text: 'Soyez concret : « je garde mon poste et je cherche pendant trois mois », pas « on verra ».' },
          { title: 'Fixez votre limite', text: 'Le point en dessous duquel votre plan B est préférable. Écrivez-le. Un chiffre noté résiste mieux à la pression.' },
          { title: 'Fixez votre objectif', text: 'Ambitieux, mais que vous pouvez expliquer avec des faits.' },
          { title: 'Imaginez le plan B de l’autre', text: 'Que fera-t-il si vous partez ? Il a peut-être plus besoin de vous que vous ne le pensez.' },
        ] }],
        ['image', 'fig:zone', 'Un accord n’est possible que si les limites se croisent. Chacun connaît la sienne, et devine celle de l’autre.'],
        ['insight', { kind: 'example', title: 'La voiture de Samir', content: `Samir vend sa voiture. Un garage lui en propose 9 000 €, tout de suite. C’est son plan B : sa limite est donc 9 000 €, pas un euro de moins.

Une acheteuse, Claire, offre 8 700 €. Sans plan B, Samir aurait hésité. Il répond simplement : « J’ai une offre à 9 000. À 9 800, elle est à vous aujourd’hui, avec les pneus d’hiver. » Claire comptait dépenser jusqu’à 11 000 €. Ils signent à 9 600 €.

Son calme ne vient pas de son caractère. Il vient de l’appel qu’il a passé au garage la veille.` }],
        ['insight', { kind: 'warning', title: 'Ne confondez pas limite et objectif', content: 'Si vous n’avez en tête que votre limite, vous finirez juste au-dessus. Gardez **les deux chiffres** : l’objectif pour ouvrir la discussion, la limite pour savoir quand partir.' }],
        ['exercise', { title: 'Votre prochaine discussion', instructions: 'Pensez à une négociation à venir, même petite : un prix, un délai, le partage des tâches. Écrivez votre plan B, votre limite, votre objectif, et une idée pour améliorer ce plan B dès cette semaine.', solution: `Exemple pour un délai trop court :

- **Plan B** : livrer une version réduite à la date prévue.
- **Limite** : cinq jours de plus au minimum pour la version complète.
- **Objectif** : dix jours.
- **Améliorer le plan B** : lister dès aujourd’hui ce que contiendrait la version réduite. Elle devient alors une vraie option, pas une menace.` }],
        ['keypoints', { points: ['Votre plan de repli dit quand accepter et quand partir.', 'La limite et l’objectif sont deux chiffres différents.', 'Améliorer son plan B est souvent la meilleure préparation.'] }],
        quiz(
          ['Que préparer avant tout le reste ?', ['Une phrase d’accroche', 'Ce que vous ferez sans accord', 'Une remise', 'Une présentation'], 1, 'Sans plan de repli, on risque d’accepter un mauvais accord juste pour en avoir un.'],
          ['On vous propose un peu moins que votre plan B. Que faire ?', ['Accepter pour en finir', 'Refuser calmement ou reprendre la discussion', 'Se fâcher', 'Baisser sa limite'], 1, 'Votre plan B vaut mieux. Vous n’avez donc aucune raison de céder.'],
        ),
      ]),
      lesson('nego-2', 'Écouter le besoin, pas la demande', 'Trouver l’intérêt derrière une position.', [
        ['text', `Deux sœurs se disputent une orange. Elles finissent par la couper en deux. L’une presse sa moitié et jette l’écorce. L’autre râpe l’écorce pour un gâteau et jette la pulpe. Chacune pouvait tout avoir. Il manquait une question.`],
        ['text', `## La position et l’intérêt

« Je veux l’orange » est une **position** : ce que l’on réclame. « Il me faut du zeste pour un gâteau » est un **intérêt** : la raison derrière. Les positions s’affrontent, car il n’y a qu’une orange. Les intérêts, eux, peuvent souvent cohabiter.

Au travail, c’est la même chose. « Je veux cette livraison vendredi » cache peut-être une réunion lundi, un client nerveux ou une ancienne mauvaise expérience. Selon la raison, la solution n’est pas la même : un résumé d’une page vendredi soir peut suffire.`],
        ['compare', { title: 'La demande et ce qu’elle cache', left: { title: 'Ce que l’on entend', points: ['« C’est trop cher »', '« Il me le faut vendredi »', '« On a toujours fait comme ça »'] }, right: { title: 'Ce qu’il peut y avoir derrière', points: ['Je dois justifier ce budget à quelqu’un', 'Je présente le projet lundi matin', 'La dernière nouveauté s’est mal passée'] } }],
        ['text', `## Trois gestes d’écoute

**Demandez ce qui compte.** « Qu’est-ce qui est le plus important pour vous là-dedans ? » passe mieux que « Pourquoi ? », qui sonne vite comme un reproche.

**Reformulez.** « Si je comprends bien, le problème n’est pas le prix mais le paiement en une fois ? » Soit l’autre confirme, soit il vous corrige. Dans les deux cas, vous avancez.

**Laissez un silence.** Après votre question, comptez jusqu’à cinq dans votre tête. C’est long. C’est aussi le moment où l’autre ajoute ce qu’il n’avait pas prévu de dire.`],
        ['cards', { title: 'Des questions qui ouvrent', cards: [{ front: '« C’est trop cher. »', back: 'Trop cher par rapport à quoi ?' }, { front: '« C’est impossible. »', back: 'Qu’est-ce qui devrait changer pour que ce soit possible ?' }, { front: '« Je dois réfléchir. »', back: 'Quel point vous fait hésiter ?' }, { front: '« Non. »', back: 'Qu’est-ce qui vous conviendrait davantage ?' }] }],
        ['insight', { kind: 'example', title: 'Le propriétaire qui ne voulait pas baisser', content: `Nadia veut louer un local à 1 200 € au lieu de 1 400 €. Le propriétaire refuse net. Elle demande alors : « Qu’est-ce qui vous inquiète le plus quand vous louez ? » Réponse : les mois vides entre deux locataires.

Elle propose un bail de trois ans, ferme, à 1 250 €. Il accepte dans la minute. Son intérêt n’était pas le montant, c’était la **tranquillité**. Elle l’a obtenue sans discuter le prix de front.` }],
        ['exercise', { title: 'Derrière le « non »', instructions: 'Reprenez un refus reçu récemment. Écrivez trois raisons possibles, puis la question que vous auriez pu poser pour savoir laquelle était la bonne.', solution: `Refus : « Pas de télétravail le lundi. »

Raisons possibles : la réunion d’équipe a lieu ce jour-là, la direction surveille les présences, ou une ancienne expérience a mal tourné.

Question : « Si la réunion du lundi se passait bien à distance pendant un mois, est-ce que cela changerait votre avis ? » Elle teste une raison et propose en même temps un essai limité.` }],
        ['keypoints', { points: ['Une position est ce que l’on réclame, un intérêt est la raison.', 'Une question ouverte vaut mieux qu’un contre-argument.', 'Reformuler évite de négocier sur un malentendu.'] }],
        quiz(
          ['« Je veux être livré vendredi. » Qu’est-ce que c’est ?', ['Un intérêt', 'Une position', 'Un plan de repli', 'Une menace'], 1, 'C’est ce qui est réclamé. La raison reste à découvrir.'],
          ['Quelle question a le plus de chances d’ouvrir la discussion ?', ['Pourquoi refusez-vous ?', 'Vous êtes sûr ?', 'Qu’est-ce qui compte le plus pour vous ?', 'C’est votre dernier mot ?'], 2, 'Elle invite à parler du besoin sans mettre l’autre en défense.'],
        ),
      ]),
      lesson('nego-3', 'Faire une offre claire', 'Formuler une proposition que l’autre peut accepter.', [
        ['text', `« On pourrait peut-être voir à faire un geste, si jamais c’est possible de votre côté. » Relisez cette phrase. Que propose-t-elle exactement ? Rien. Et l’autre ne peut donc rien accepter. Une bonne offre tient en deux phrases, et l’on peut y répondre par oui.`],
        ['text', `## La forme : « si vous…, alors je… »

Une offre utile relie ce que vous donnez à ce que vous demandez : **« Si vous signez avant le 15, alors j’inclus la formation. »** La condition vient en premier. Elle montre que votre geste a une valeur et n’est pas offert à qui insiste.

Comparez avec : « Bon, j’inclus la formation. Et si vous pouviez signer avant le 15… » Vous avez déjà donné. La demande devient une faveur.`],
        ['text', `## Le fond : échanger ce qui coûte peu contre ce qui compte

Tout le monde n’accorde pas la même valeur aux mêmes choses. Un délai plus souple ne vous coûte peut-être rien et sauve la semaine de l’autre. Cherchez ces écarts : le prix, le délai, la durée, le mode de paiement, la garantie, une recommandation.

Quand on ne discute que du prix, chaque euro gagné par l’un est perdu par l’autre. Dès qu’il y a **plusieurs sujets sur la table**, l’échange devient possible.`],
        ['steps', { title: 'Construire l’offre', steps: [
          { title: 'Rappelez ce qui compte pour l’autre', text: '« Vous m’avez dit que le plus important était de ne pas avoir de local vide. »' },
          { title: 'Posez votre condition et votre geste', text: '« Si vous acceptez 1 250 €, je m’engage sur trois ans. »' },
          { title: 'Donnez une raison vérifiable', text: '« C’est le prix des deux locaux voisins. » Un critère extérieur ne froisse personne.' },
          { title: 'Taisez-vous', text: 'Le premier qui parle après une offre se met souvent à l’affaiblir. Laissez-la travailler.' },
        ] }],
        ['insight', { kind: 'warning', title: 'Ne négociez pas contre vous-même', content: 'Vous annoncez 1 250. Silence. Vous enchaînez : « Enfin, 1 300, ça irait aussi. » Personne ne vous l’avait demandé. **Attendez une réponse** avant de bouger, et ne bougez que contre quelque chose.' }],
        ['insight', { kind: 'example', title: 'Une demande d’augmentation, de bout en bout', content: `**Rappel.** « Vous vouliez réduire les retards de livraison cette année. »

**Faits.** « Depuis mars, les commandes que je suis partent à l’heure, et j’ai formé deux collègues. »

**Offre.** « Si mon salaire passe à 2 600 €, je prends en charge la formation de toute l’équipe d’ici juin. »

**Silence.**

**Si c’est non.** « D’accord. Qu’est-ce qui rendrait cela possible, et quand pouvons-nous en reparler ? » On repart avec une condition et une date, pas les mains vides.` }],
        ['exercise', { title: 'Réécrivez cette offre', instructions: 'Transformez cette phrase en offre claire : « Ce serait bien d’avoir une petite réduction, vu qu’on commande souvent. »', solution: '« Nous avons commandé quatre fois cette année. **Si vous nous faites 8 % de remise, nous signons aujourd’hui pour les douze prochains mois.** » Un fait, une condition, un geste précis. On peut y répondre par oui, par non ou par un autre chiffre.' }],
        ['keypoints', { points: ['Une offre claire peut recevoir un oui.', '« Si vous…, alors je… » : la condition d’abord.', 'Plusieurs sujets sur la table permettent d’échanger.', 'Après l’offre, on se tait.'] }],
        quiz(
          ['Quelle phrase est une vraie offre ?', ['On peut sûrement s’arranger', 'Si vous payez comptant, je baisse de 5 %', 'C’est mon dernier prix, enfin presque', 'Que pouvez-vous faire ?'], 1, 'Elle dit ce que vous demandez et ce que vous donnez, avec un chiffre.'],
          ['Vous venez de faire votre offre, l’autre se tait. Que faites-vous ?', ['Vous améliorez l’offre', 'Vous attendez', 'Vous vous excusez', 'Vous changez de sujet'], 1, 'Son silence est une réflexion. En parlant, vous risquez de céder sans contrepartie.'],
          ['La discussion bloque sur le prix. Quelle est la meilleure piste ?', ['Répéter le même chiffre', 'Ajouter un autre sujet, comme le délai ou la durée', 'Partager la différence en deux', 'Hausser le ton'], 1, 'Un deuxième sujet permet d’échanger ce qui coûte peu contre ce qui compte.'],
        ),
      ]),
    ]],
  ]),

  course('cell', 'La cellule, une ville miniature', 'Une centrale, des routes, une bibliothèque. Tout y est.', 'Sciences', [
    ['Visite de la ville', [
      lesson('cell-1', 'Le noyau, la bibliothèque', 'Expliquer comment la cellule utilise l’ADN sans le sortir du noyau.', [
        overview('Collège et lycée', ['Situer le noyau, les mitochondries et la membrane', 'Expliquer le rôle de chacun avec une image juste', 'Relier un repas à l’énergie d’un muscle']),
        ['text', `Dans presque chacune de vos cellules se cachent environ **deux mètres d’ADN**, repliés dans un noyau de quelques millièmes de millimètre. C’est comme ranger des kilomètres de fil dans une balle de tennis, et pouvoir retrouver le bon centimètre en quelques minutes.`],
        ['image', 'fig:cellule', 'Une cellule animale, très simplifiée. Dans la réalité, elle contient des centaines de mitochondries et bien d’autres éléments.'],
        ['text', `## Des plans qu’on ne prête pas

Imaginez une ville dont tous les plans sont conservés dans une seule bibliothèque : ceux des ponts, des fours, des camions. Ces originaux sont trop précieux pour circuler sur un chantier. On ne les sort jamais. On en fait des copies.

Le **noyau** est cette bibliothèque. Il garde l’ADN, qui contient les plans des protéines. Les protéines font presque tout dans la cellule : elles construisent, transportent, découpent, défendent.`],
        ['steps', { title: 'Du plan à l’objet', steps: [
          { title: 'On ouvre le bon livre', text: 'La cellule déroule la petite portion d’ADN dont elle a besoin : un **gène**.' },
          { title: 'On copie la page', text: 'La copie s’appelle l’ARN messager. Cette étape est la *transcription*.' },
          { title: 'La copie sort du noyau', text: 'Elle passe par de petites ouvertures, les pores nucléaires. L’original reste à l’intérieur.' },
          { title: 'L’atelier la lit', text: 'Les **ribosomes** assemblent la protéine en suivant la copie. C’est la *traduction*.' },
          { title: 'La copie est détruite', text: 'Elle ne dure pas. La cellule garde ainsi le contrôle sur ce qu’elle fabrique.' },
        ] }],
        ['text', `## Même bibliothèque, métiers différents

Une cellule de votre œil et une cellule de votre foie contiennent le même ADN. Pourtant, elles ne se ressemblent pas. Elles n’ouvrent simplement **pas les mêmes livres**. C’est ce choix, et non le contenu de la bibliothèque, qui fait le métier d’une cellule.`],
        ['insight', { kind: 'warning', title: 'Des exceptions intéressantes', content: 'Vos globules rouges n’ont pas de noyau : ils s’en débarrassent en mûrissant, ce qui laisse plus de place pour transporter l’oxygène. Sans bibliothèque, ils ne peuvent plus se réparer. Ils vivent environ quatre mois, puis sont remplacés.' }],
        ['exercise', { title: 'Racontez une fabrication', instructions: 'La cellule a besoin d’une protéine pour cicatriser. Racontez ce qui se passe en cinq phrases, en utilisant l’image de la ville, puis soulignez les vrais noms : noyau, gène, ARN messager, ribosome, protéine.', solution: 'La ville a besoin d’un outil de réparation. À la bibliothèque (**noyau**), on ouvre le bon livre (**gène**). On en photocopie une page (**ARN messager**) et le coursier l’emporte à l’atelier. L’ouvrier (**ribosome**) suit le plan pièce par pièce. L’outil terminé est la **protéine**, et la photocopie est jetée.' }],
        ['keypoints', { points: ['Le noyau conserve l’ADN, qui ne sort pas.', 'L’ARN messager est une copie temporaire d’un gène.', 'Les cellules d’un même corps ont le même ADN mais n’utilisent pas les mêmes gènes.'] }],
        quiz(
          ['Qu’est-ce qui sort du noyau pour fabriquer une protéine ?', ['L’ADN entier', 'Une copie appelée ARN messager', 'Le noyau lui-même', 'Une mitochondrie'], 1, 'L’original reste protégé. Seule une copie temporaire voyage.'],
          ['Pourquoi une cellule de l’œil diffère-t-elle d’une cellule du foie ?', ['Leur ADN est différent', 'Elles n’utilisent pas les mêmes gènes', 'L’une n’a pas d’ADN', 'Elles n’ont pas le même âge'], 1, 'Même bibliothèque, livres ouverts différents.'],
        ),
      ]),
      lesson('cell-2', 'Les mitochondries, la centrale', 'Relier un repas à l’énergie disponible dans un muscle.', [
        ['text', `Vous montez un escalier en courant. En haut, vous respirez fort. Vos muscles réclament de l’oxygène, mais pour quoi faire exactement ? La réponse se trouve dans des structures si petites qu’il en tiendrait des centaines dans une seule cellule.`],
        ['text', `## Transformer le repas en énergie utilisable

Une ville ne peut pas brancher ses lampes sur un tas de charbon. Il lui faut une centrale qui le transforme en électricité. Vos cellules ont le même problème : le sucre contient de l’énergie, mais sous une forme peu pratique.

Les **mitochondries** font la conversion. Elles utilisent des produits issus du sucre et des graisses, avec de l’oxygène, pour fabriquer de l’**ATP**, une petite molécule que toute la cellule sait utiliser. Au passage, elles rejettent du dioxyde de carbone et de l’eau. Voilà pourquoi vous inspirez de l’oxygène et expirez du dioxyde de carbone : c’est l’entrée et la cheminée de la centrale.`],
        ['steps', { title: 'Du pain au mouvement', steps: [
          { title: 'Vous digérez', text: 'L’amidon du pain est découpé en **glucose**, qui passe dans le sang.' },
          { title: 'Le glucose entre dans la cellule', text: 'Il est coupé en deux dans le cytoplasme. Un peu d’ATP est déjà produit.' },
          { title: 'La mitochondrie prend le relais', text: 'Avec l’oxygène, elle en tire bien plus d’ATP. Il en sort du dioxyde de carbone et de l’eau.' },
          { title: 'Le muscle dépense l’ATP', text: 'Ses fibres glissent les unes contre les autres, et vous montez une marche.' },
        ] }],
        ['compare', { title: 'Avec ou sans oxygène', left: { title: 'Sprint très intense', points: ['L’oxygène n’arrive pas assez vite', 'La cellule produit de l’ATP rapidement, mais peu par glucose', 'On ne tient pas longtemps'] }, right: { title: 'Course tranquille', points: ['Les mitochondries travaillent à plein', 'Beaucoup plus d’ATP par glucose', 'On peut durer des heures'] } }],
        ['text', `## Plus de besoins, plus de centrales

Le nombre de mitochondries dépend du travail. Une cellule du muscle cardiaque, qui ne se repose jamais, en est remplie. L’entraînement d’endurance en fait aussi augmenter la quantité dans les muscles : c’est une des raisons pour lesquelles on s’essouffle moins après quelques semaines.`],
        ['insight', { kind: 'idea', title: 'D’anciennes locataires', content: 'Les mitochondries ont leur **propre ADN**, distinct de celui du noyau. L’explication la mieux soutenue est étonnante : ce seraient les descendantes de bactéries, intégrées il y a plus d’un milliard d’années par une autre cellule. Chez l’être humain, elles se transmettent presque uniquement par la mère.' }],
        ['exercise', { title: 'Expliquez l’essoufflement', instructions: 'En quatre phrases, expliquez à un enfant de dix ans pourquoi on respire plus vite en courant. Utilisez les mots centrale, carburant et oxygène.', solution: '« Dans tes muscles, il y a de minuscules centrales. Leur carburant vient de ce que tu manges, et elles ont besoin d’oxygène pour le transformer. Quand tu cours, elles travaillent plus fort et en demandent davantage. Alors tu respires plus vite, pour leur en apporter et pour évacuer leurs fumées, le dioxyde de carbone. »' }],
        ['keypoints', { points: ['Les mitochondries produisent l’essentiel de l’ATP de la cellule.', 'Elles ont besoin d’oxygène et rejettent du dioxyde de carbone et de l’eau.', 'Une cellule qui travaille beaucoup en contient davantage.'] }],
        quiz(
          ['Quel est le produit utile fabriqué par la mitochondrie ?', ['L’ADN', 'L’ATP', 'Le glucose', 'L’oxygène'], 1, 'L’ATP est l’énergie sous la forme que toute la cellule sait utiliser.'],
          ['D’où vient le dioxyde de carbone que vous expirez ?', ['De l’air inspiré, inchangé', 'De la transformation des nutriments dans les cellules', 'Des poumons, qui le fabriquent', 'Du cœur'], 1, 'C’est un déchet de la production d’énergie, transporté par le sang jusqu’aux poumons.'],
        ),
      ]),
      lesson('cell-3', 'La membrane, les portes de la ville', 'Expliquer comment la cellule choisit ce qui entre et ce qui sort.', [
        ['text', `Une ville sans porte étouffe. Une ville sans mur est envahie. La cellule résout ce problème avec une paroi environ dix mille fois plus fine qu’une feuille de papier, et qui trie en permanence.`],
        ['text', `## Un mur gras qui tient tout seul

La **membrane** est faite de deux couches de molécules appelées phospholipides. Leur tête aime l’eau, leur queue la fuit. Plongées dans l’eau, elles se rangent d’elles-mêmes : têtes dehors, queues cachées au milieu. Personne ne construit le mur, il s’assemble.

Cette couche grasse arrête la plupart des substances dissoutes dans l’eau. L’oxygène et le dioxyde de carbone, eux, la traversent facilement. C’est commode, puisque les mitochondries en dépendent.`],
        ['cards', { title: 'Qui passe, et comment ?', cards: [{ front: 'L’oxygène', back: 'Il traverse librement, du plus concentré vers le moins concentré.' }, { front: 'L’eau', back: 'Elle passe surtout par des canaux spéciaux, les aquaporines.' }, { front: 'Le glucose', back: 'Il lui faut un transporteur, comme une porte à sa taille.' }, { front: 'Le sodium', back: 'La cellule le rejette avec une pompe, qui consomme de l’ATP.' }] }],
        ['text', `## Des portes avec des gardiens

Dans ce mur sont plantées des **protéines**. Certaines sont des portes, d’autres des pompes, d’autres des sonnettes. L’insuline, par exemple, appuie sur une sonnette de la cellule musculaire. En réponse, la cellule installe davantage de portes à glucose, et le sucre quitte le sang.

Laisser passer dans le sens naturel ne coûte rien. Pomper **à contre-courant** demande de l’énergie. Une bonne partie de l’ATP que vous dépensez au repos sert justement à faire tourner ces pompes.`],
        ['insight', { kind: 'example', title: 'Pourquoi la salade s’affaisse', content: `Vous salez des tranches de concombre. Dix minutes plus tard, elles baignent dans l’eau. Vous n’avez pourtant rien ajouté.

Il y a maintenant plus de sel dehors que dans les cellules. L’eau traverse les membranes vers le côté le plus salé : c’est **l’osmose**. Les cellules se vident, le concombre ramollit. C’est aussi pour cela que boire de l’eau de mer donne soif au lieu de désaltérer.` }],
        ['insight', { kind: 'warning', title: 'Une membrane n’est pas une passoire', content: 'Une passoire trie par la taille. La membrane trie surtout selon la **nature** de la molécule. Le sodium est minuscule et reste pourtant bloqué, parce que sa charge électrique l’empêche de traverser la couche grasse.' }],
        ['exercise', { title: 'L’expérience du concombre', instructions: 'Coupez six tranches. Salez-en trois, laissez les autres. Attendez vingt minutes, puis comparez leur fermeté et l’eau dans l’assiette. Expliquez le résultat avec les mots membrane, eau et concentration.', solution: 'Les tranches salées sont plus molles et entourées d’eau. Le sel augmente la **concentration** à l’extérieur. L’**eau** traverse la **membrane** vers ce côté pour réduire l’écart, et les cellules perdent la pression qui les gardait fermes. Les tranches témoins montrent que le temps seul n’explique pas ce changement.' }],
        ['keypoints', { points: ['La membrane est une double couche de phospholipides qui s’assemble seule.', 'Des protéines servent de portes, de pompes et de récepteurs.', 'Passer à contre-courant coûte de l’ATP.', 'L’eau va vers le côté le plus concentré : c’est l’osmose.'] }],
        quiz(
          ['Pourquoi le sodium ne traverse-t-il pas seul la membrane ?', ['Il est trop gros', 'Sa charge électrique l’en empêche', 'Il est trop lourd', 'Il n’y en a pas dans le corps'], 1, 'Une particule chargée ne franchit pas la couche grasse sans aide.'],
          ['Que fait l’insuline sur une cellule musculaire ?', ['Elle détruit le glucose', 'Elle lui fait installer plus de portes à glucose', 'Elle perce la membrane', 'Elle fabrique du sucre'], 1, 'Elle agit comme une sonnette. La cellule répond en ouvrant davantage de portes.'],
          ['Quel organite fournit l’énergie des pompes de la membrane ?', ['Le noyau', 'La membrane', 'La mitochondrie', 'Le ribosome'], 2, 'La mitochondrie produit l’ATP que les pompes consomment.'],
        ),
      ]),
    ]],
  ]),
];
