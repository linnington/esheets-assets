'use strict';
importScripts('rules.js','coach.js');
onmessage = ({data}) => postMessage(Hoot.choose(data.position,data.level));
