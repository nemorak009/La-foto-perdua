(function (global) {
  'use strict';
  // Subtítulos en catalán de los cuatro cassettes y del vídeo del cine. Son una
  // TRADUCCIÓN de lo que se oye (voz original en inglés): aprobada por la
  // usuaria. Cada línea: [desde, hasta, texto], en segundos del archivo. La raya
  // marca al presentador, no a Mae.
  var LPD = global.LPD = global.LPD || {};

  var LINIES = {
    cass_infancia: [
      [0.0, 2.6, '— On vas créixer, durant els anys d’escola?'],
      [2.7, 5.5, 'Vaig créixer al South Side de Chicago.'],
      [5.6, 10.3, 'Vaig néixer a Alabama. Ens vam mudar a Chicago abans que comencés l’escola,'],
      [10.4, 12.4, 'així que vaig créixer al South Side.'],
      [12.4, 16.8, 'Vaig anar sempre a les escoles públiques de Chicago.'],
      [16.9, 18.4, '— Molt bé.'],
      [18.9, 24.15, 'I tot aquell temps vaig participar en projectes de ciències, però també ballava contínuament.'],
      [24.2, 28.5, 'Volia ser ballarina professional. M’encantava la dansa. Vaig fer moltes classes d’art.'],
      [28.5, 30.0, 'Vaig haver de triar.'],
      [30.3, 34.1, 'Quan em graduava de la universitat, i això és literalment cert,'],
      [34.2, 40.9, 'vaig haver de triar entre venir a Nova York per intentar ser ballarina professional o anar a la facultat de medicina.'],
      [41.5, 44.9, 'Sempre dic que la meva mare em va ajudar a decidir-ho. Em va dir:'],
      [45.0, 50.1, '«Si ets metgessa sempre pots ballar, però si ets ballarina no necessàriament pots fer de metgessa.»']
    ],
    cass_nasa: [
      [0.0, 2.45, '— En quines missions del transbordador vas anar?'],
      [2.5, 3.55, 'Vaig volar una vegada.'],
      [3.6, 11.1, 'Vaig volar amb l’Spacelab J. Es va fer amb l’agència espacial japonesa i era una missió de laboratori.'],
      [11.2, 14.6, 'Portàvem un laboratori a la part del darrere del transbordador.'],
      [14.8, 16.6, '— I quina missió del transbordador era?'],
      [16.8, 21.8, 'Era la STS-47, però en realitat va ser el vol número 50 del transbordador espacial.'],
      [22.0, 27.1, 'Les numeraven per l’ordre en què les posaven al calendari de vols.'],
      [27.2, 31.55, 'Però si el vol s’endarreria o passava alguna cosa, potser volaves més tard del previst.'],
      [31.6, 33.8, 'I es mantenia el número.'],
      [34.0, 37.9, 'Així que la STS-47 va volar amb aquella càrrega i tota la resta.'],
      [38.1, 39.55, 'Vam volar amb l’Endeavour.'],
      [39.55, 40.8, '— L’Endeavour, és clar.'],
      [40.85, 43.2, 'Va ser una gran missió.']
    ],
    cass_solar: [
      [0.0, 7.2, 'El que passa amb tota la conferència és que, quan hi pensava, la meva idea era'],
      [7.3, 10.6, 'que l’exploració espacial té molts usos.'],
      [10.8, 17.1, 'I només donarà fruits, només sabrem com s’ha d’utilitzar, a mesura que hi participi més gent.'],
      [17.4, 25.1, 'Com que havia treballat en països en desenvolupament, m’entusiasmava com s’hi podia fer servir la teledetecció:'],
      [25.3, 29.9, 'la teledetecció per satèl·lit, i les telecomunicacions per satèl·lit'],
      [30.0, 34.6, 'per poder arribar a llocs on no arriben les línies telefòniques.'],
      [34.8, 36.7, 'I en això estava molt centrada.'],
      [36.75, 43.1, 'Acabava de deixar la NASA i pensava: com faig servir aquest coneixement increïble i el combino amb altres coses?']
    ],
    cass_secreta: [
      [0.0, 6.6, 'Sortir a Star Trek va ser genial. D’entrada, no t’imagines que els decorats són molt sòlids.'],
      [6.85, 11.75, 'Vaig poder passar l’estona amb Worf, conèixer Riker i tota mena de coses així.'],
      [11.8, 16.9, 'Va ser una experiència fantàstica, perquè en molts sentits era tancar el cercle.'],
      [17.1, 19.5, 'De petita mirava Star Trek,'],
      [19.55, 25.95, 'i en veure Nichelle Nichols fent de tinent sabia que algú connectava amb la meva idea de l’espai.'],
      [26.0, 30.5, 'I ara hi he pogut tornar i ajudar a confirmar que sí, que això passa de debò.']
    ],
    video_cine: [
      [7.4, 10.65, 'Vaig créixer als anys seixanta. Vivia al South Side de Chicago'],
      [10.7, 15.8, 'i era una nena a qui li encantava mirar les estrelles.'],
      [16.0, 17.9, 'M’imaginava que hi anava.'],
      [18.0, 21.3, 'Ho estudiava tot sobre el programa Apollo.'],
      [21.4, 25.3, 'Sabia quina missió es faria, quan, i què havia d’aconseguir.'],
      [25.9, 30.9, 'Vaig decidir estudiar medicina perquè volia fer una cosa que es deia enginyeria biomèdica.'],
      [31.1, 35.7, 'Mentre estudiava, vaig poder anar a treballar en un camp de refugiats cambodjans.'],
      [35.8, 37.55, 'Vaig anar a Cuba amb un grup d’estudi.'],
      [37.6, 40.25, 'Vaig treballar amb els Metges Voladors a l’Àfrica Oriental,'],
      [40.3, 43.2, 'però encara volia anar a l’espai, i m’hi vaig presentar.'],
      [43.3, 47.1, 'Vaig agafar el telèfon i vaig trucar al Centre Espacial Johnson.'],
      [47.3, 52.3, 'Vaig dir: «Voldria una sol·licitud per ser astronauta.»'],
      [52.6, 54.0, 'No van riure.'],
      [54.1, 55.8, 'Vaig enviar la sol·licitud.'],
      [55.9, 60.45, 'Potser sona una mica ingenu, però quan em vaig presentar al programa d’astronautes,'],
      [60.5, 65.9, 'ni tan sols vaig pensar si seria la primera dona afroamericana a l’espai ni res d’això.'],
      [66.0, 68.25, 'Ni m’ho vaig plantejar: volia anar a l’espai.'],
      [68.3, 71.55, 'Tant me feia si abans que jo hi havien anat mil persones'],
      [71.6, 74.6, 'o no hi havia anat ningú: hi volia anar.'],
      [75.5, 83.2, 'Vaig pensar que era important endur-me a l’espai coses que representessin gent que a vegades no s’inclou.'],
      [84.1, 88.8, 'Així que em vaig endur un pòster de Judith Jamison ballant «Cry».'],
      [89.0, 94.0, 'També una estàtua bundu, de la societat de dones de l’Àfrica Occidental.'],
      [94.2, 100.95, 'I una bandera de l’Alpha Kappa Alpha, la germandat de dones afroamericanes més antiga dels Estats Units,'],
      [101.0, 103.75, 'perquè elles no hi havien estat incloses.'],
      [103.8, 106.6, 'I vaig pensar que era important fer-ho.'],
      [109.2, 115.1, 'Per a mi, va ser una experiència que em va fer sentir molt connectada amb l’univers.'],
      [115.3, 121.1, 'Vaig sentir que jo formava part d’aquest univers tant com qualsevol estrella, com qualsevol cometa.'],
      [121.2, 125.3, 'Em va ajudar a veure que ara mateix ja som a l’espai.'],
      [125.4, 128.1, 'Aquesta Terra forma part d’aquell univers.'],
      [128.2, 131.95, 'Aquella va ser la gran connexió. I llavors vaig mirar avall i vaig veure Chicago.'],
      [132.0, 135.8, 'Vaig pensar en la nena que donava per fet que aniria a l’espai.'],
      [136.0, 139.8, 'Què hauria pensat la nena que vaig ser, si m’hagués conegut?'],
      [140.0, 142.4, 'Crec que li hauria encantat.']
    ]
  };

  // Línea que toca en ese segundo, o null si no habla nadie.
  function linia(id, seg) {
    var ls = LINIES[id] || [];
    for (var i = 0; i < ls.length; i++) if (seg >= ls[i][0] && seg < ls[i][1]) return ls[i][2];
    return null;
  }

  LPD.subtitols = { LINIES: LINIES, linia: linia };
  if (typeof module !== 'undefined' && module.exports) module.exports = LPD.subtitols;
})(typeof window !== 'undefined' ? window : global);
