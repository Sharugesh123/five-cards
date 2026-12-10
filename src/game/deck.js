/* eslint-disable */
import { SUITS, RANKS, RANK_PTS } from "../game/constants";


export function genCode(){return Math.random().toString(36).substring(2,7).toUpperCase();}

export function makeDeck(){const d=[];for(const s of SUITS)for(const r of RANKS)d.push({suit:s,rank:r,pts:RANK_PTS[r],id:`${r}-${s}`});return d;}

export function shuffle(d){const a=[...d];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

export function cardPts(c,wc){return(wc&&c.rank===wc.rank)?0:c.pts;}

export function handTotal(cards,wc){return(cards||[]).reduce((s,c)=>s+cardPts(c,wc),0);}
