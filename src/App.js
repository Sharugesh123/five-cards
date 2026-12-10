/* eslint-disable */
import { useState, useEffect } from "react";
import "./classic.css";
import { AI_NAMES } from "./game/constants";
import { Styles } from "./components/ui";
import { SplashScreen } from "./screens/SplashScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { FriendsLobby } from "./screens/FriendsLobby";
import { OnlineGameScreen } from "./screens/OnlineGameScreen";
import { AIGameScreen } from "./screens/AIGameScreen";


// ── App Root ──────────────────────────────────────────────────────────────────
export default function App(){
  const [profile,setProfile]=useState(()=>{try{return {...{name:"Player",played:0,wins:0,skin:"red"},...JSON.parse(localStorage.getItem("five-cards-profile"))};}catch{return {name:"Player",played:0,wins:0,skin:"red"};}});
  useEffect(()=>{try{localStorage.setItem("five-cards-profile",JSON.stringify(profile));}catch{}document.documentElement.style.setProperty("--back",({red:"#7d302d",blue:"#203e65",green:"#245c43"})[profile.skin]||"#7d302d");},[profile]);
  const [screen,setScreen]=useState("splash");
  const [config,setConfig]=useState({players:["You","Muthu"],limit:300,penalty:50,roomCode:null,myName:null});
  return(
    <>
      <Styles/>
      {screen==="splash"&&<SplashScreen onDone={()=>setScreen("home")}/>}
      {screen==="home"&&(
        <HomeScreen
          profile={profile} onProfile={setProfile}
          onPlayAI={(n,l,p,difficulty)=>{
            setConfig({players:["You",...AI_NAMES.slice(0,n-1)],difficulty,limit:l,penalty:p||50,roomCode:null,myName:null});
            setScreen("ai");
          }}
          onPlayFriends={(l,p)=>{setConfig(prev=>({...prev,limit:l,penalty:p||50}));setScreen("lobby");}}
        />
      )}
      {screen==="lobby"&&(
        <FriendsLobby scoreLimit={config.limit} penalty={config.penalty||50}
          onStart={(players,limit,roomCode,myName)=>{setConfig(p=>({...p,players,limit,roomCode,myName}));setScreen("online");}}
          onBack={()=>setScreen("home")}/>
      )}
      {screen==="online"&&<OnlineGameScreen roomCode={config.roomCode} myName={config.myName} onQuit={()=>setScreen("home")}/>}
      {screen==="ai"&&<AIGameScreen difficulty={config.difficulty} onResult={won=>setProfile(p=>({...p,played:p.played+1,wins:p.wins+(won?1:0)}))} players={config.players} scoreLimit={config.limit} penaltyPoints={config.penalty||50} onQuit={()=>setScreen("home")}/>}
    </>
  );
}
