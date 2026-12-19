'use strict';
// Schnittplan. Vollständiges Album, aber pro Situation nur ein Einsatz.
// Titel und Laufzeiten: Universal Music, 2004 Digital Remaster.
// https://www.universalmusic.it/popular-music/album/another-green-world_30748041209/
// Die Kennungen führen zu den von Universal Music bereitgestellten Albumfassungen.
const tracks=[
 [1,"Sky Saw","03:25","bNwhtnaoVZU"],
 [2,"Over Fire Island","01:49","D9CEpxQq0ls"],
 [3,"St Elmo's Fire","02:56","AZKch8dZ61w"],
 [4,"In Dark Trees","02:30","OH4oeGU_o1U"],
 [5,"The Big Ship","03:01","2Tqy6be0Juc"],
 [6,"I'll Come Running","03:48","KY1Xxl9ZyfM"],
 [7,"Another Green World","01:28","X1GH9WN92s0"],
 [8,"Sombre Reptiles","02:26","2n3_bLgx4l8"],
 [9,"Little Fishes","01:30","Rzkbu0pA71o"],
 [10,"Golden Hours","04:01","Xkwi8N7Ghw8"],
 [11,"Becalmed","03:56","rfxtPQgoIqA"],
 [12,"Zawinul/Lava","03:00","JCNdsm3YLAg"],
 [13,"Everything Merges With The Night","03:59","WQjrTh33gUs"],
 [14,"Spirits Drifting","02:44","QqjF3xTpuaw"],
].map(([number,title,time,video])=>({number,title,time,video}));
const places={
 albuquerque:'Albuquerque',coast:'Kalifornische Küste',cappadocia:'Kappadokien',final:'Langstrecke'
};
// Beide Wetterlagen teilen denselben Einsatz nach der Entscheidung.
// Gesang bleibt zwischen den Flügen. Der letzte Einsatz gehört allein der Langstrecke.
const plan=[
 ['albuquerque','lift',7,'air','Der Korb löst sich vom Boden.'],
 ['albuquerque','weather-chosen',8,'air','Der Morgen ist gewählt. Beide Wetterlagen klingen gleich.'],
 ['albuquerque','compare',1,'after','Beide Flugspuren liegen übereinander.'],
 ['albuquerque','home',6,'after','Zurück auf dem Startfeld.'],
 ['coast','probe',9,'air','Die erste Sonde steigt über dem Wasser.'],
 ['coast','headland',2,'air','Der Ballon lässt das Kap hinter sich.'],
 ['coast','lull',11,'air','Die Küste steht im Bild fast still.'],
 ['coast','landed',10,'after','Nach der Landung am Strand.'],
 ['cappadocia','valley',4,'air','Noch liegt der Talboden im Schatten.'],
 ['cappadocia','crest',12,'air','Der Korb kommt über den ersten Grat.'],
 ['cappadocia','drift',14,'air','Die lange Fahrt über die Hochebene.'],
 ['cappadocia','landed',3,'after','Der Korb steht jenseits des Tals.'],
 ['cappadocia','night',13,'after','Am Abend vor der letzten Reise.'],
 ['final','past-last-field',5,'final','Der Pilot lässt die letzte vertraute Landewiese hinter sich.']
].map(([place,event,number,role,cue])=>({place,event,role,cue,...tracks.find(t=>t.number===number)}));
function cueAt(place,event){
 return plan.find(t=>t.place===place&&t.event===event)??null;
}
function url(track){return 'https://www.youtube.com/watch?v='+track.video}
module.exports={places,plan,tracks,cueAt,url};
