/* eslint-disable */
import { useState } from "react";
import { AI_NAMES } from "./game/constants";
import { Styles } from "./components/ui";
import { SplashScreen } from "./screens/SplashScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { FriendsLobby } from "./screens/FriendsLobby";
import { OnlineGameScreen } from "./screens/OnlineGameScreen";
import { AIGameScreen } from "./screens/AIGameScreen";


// ── App Root ──────────────────────────────────────────────────────────────────
export default function App(){
  const [screen,setScreen]=useState("splash");
  const [config,setConfig]=useState({players:["You","Muthu"],limit:300,penalty:50,roomCode:null,myName:null});
  return(
    <>
      <Styles/>
      {screen==="splash"&&<SplashScreen onDone={()=>setScreen("home")}/>}
      {screen==="home"&&(
        <HomeScreen
          onPlayAI={(n,l,p)=>{
            setConfig({players:["You",...AI_NAMES.slice(0,n-1)],limit:l,penalty:p||50,roomCode:null,myName:null});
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
      {screen==="ai"&&<AIGameScreen players={config.players} scoreLimit={config.limit} penaltyPoints={config.penalty||50} onQuit={()=>setScreen("home")}/>}
    </>
  );
}
