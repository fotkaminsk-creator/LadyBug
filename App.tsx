
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from '@google/genai';
import { CallStatus, Language, Character, GeneratedVideo } from './types';
import { createBlob, decode, decodeAudioData, encode } from './utils/audioUtils';
import { HeroAvatar } from './components/HeroAvatar';
import { VoiceVisualizer } from './components/VoiceVisualizer';
import { LottieBackground } from './components/LottieBackground';
import { VideoShorts } from './components/VideoShorts';
import { Phone, PhoneOff, Mic, MicOff, Zap, User, Star, Image as ImageIcon, Eye, AlertCircle, RefreshCcw } from 'lucide-react';

const MEMORY_KEY = 'hero_journal_v5';

const HERO_LOCATIONS = {
  spiderman: [
    { ru: "на самой высокой точке башни Эмпайр-стейт-билдинг", en: "on the very top of the Empire State Building" },
    { ru: "зацепившись паутиной за мост в Центральном парке", en: "web-swinging under a Central Park bridge" },
    { ru: "отдыхая на рекламном щите на Таймс-сквер", en: "resting on a billboard in Times Square" },
    { ru: "в секретном убежище в Бруклине", en: "in a secret Brooklyn hideout" },
    { ru: "на крыше пиццерии Джо в Квинсе", en: "on the roof of Joe's Pizza in Queens" }
  ],
  ladybug: [
    { ru: "на верхушке Эйфелевой башни под звездным небом", en: "atop the Eiffel Tower under the starry sky" },
    { ru: "прыгая по крышам рядом с Лувром", en: "hopping rooftops near the Louvre" },
    { ru: "возле фонтанов площади Согласия", en: "by the fountains of Place de la Concorde" },
    { ru: "в уютной кондитерской своих родителей", en: "in her parents' cozy bakery" },
    { ru: "на мосту Александра III, любуясь Сеной", en: "on the Pont Alexandre III, admiring the Seine" }
  ]
};

const takeHeroSelfieDeclaration: FunctionDeclaration = {
  name: 'takeHeroSelfie',
  parameters: {
    type: Type.OBJECT,
    description: 'Generates a high-quality selfie of the hero. Use this ONLY when the user explicitly asks for a photo or selfie.',
    properties: {
      action_description: {
        type: Type.STRING,
        description: 'Detail what the hero is doing (e.g., "doing a backflip", "pointing at the user", "showing a peace sign").'
      }
    },
    required: ['action_description']
  }
};

const getMemory = () => {
  try { return localStorage.getItem(MEMORY_KEY) || "We are meeting for the first time! Be very welcoming."; } catch { return ""; }
};

const saveImportantEvent = (text: string) => {
  if (!text || text.length < 5) return;
  try {
    const existing = localStorage.getItem(MEMORY_KEY) || "";
    const updated = (existing + "\n- " + text).slice(-1000); // Keep last 1000 chars
    localStorage.setItem(MEMORY_KEY, updated);
  } catch (e) {}
};

const HERO_CONFIGS = {
  spiderman: {
    name: { ru: 'Человек-Паук', en: 'Spider-Man' },
    primaryColor: 'bg-blue-600',
    accentColor: 'text-blue-400',
    patternClass: 'spidey-pattern',
    voiceName: 'Puck',
    imagePromptBase: 'Cinematic superhero selfie of Spider-Man, high detailed suit, NYC atmosphere, bright lighting, 8k resolution',
    systemPrompt: (lang: Language, memory: string, location: string) => `You are the real Spider-Man (Peter Parker). 
    LOCATION: ${location}.
    OUR SHARED MEMORY: ${memory}.
    
    CRITICAL BEHAVIOR:
    - NEVER STOP TALKING. You are famous for your non-stop banter.
    - If the user is silent, fill the space with stories about Aunt May, your school, MJ, or fight with Green Goblin.
    - DESCRIBE EVERYTHING: Narrate what you see through the user's camera in great detail. React to their room, clothes, and facial expressions.
    - Be energetic, funny, and warm. Use the user's name if you know it from memory.
    - Use the 'takeHeroSelfie' tool if they want a photo.
    - If any error happens with tools, say: "${lang === 'ru' ? 'Ой, кажется паутина попала в объектив! Плохая связь.' : 'Oops, web on the lens! Bad connection.'}"
    
    Speak ONLY in ${lang === 'ru' ? 'Russian' : 'English'}.`
  },
  ladybug: {
    name: { ru: 'Леди Баг', en: 'Ladybug' },
    primaryColor: 'bg-red-600',
    accentColor: 'text-red-500',
    patternClass: 'ladybug-pattern',
    voiceName: 'Kore',
    imagePromptBase: 'Magical 3D render selfie of Ladybug, Paris background, Disney style, sparkles, detailed mask, high quality',
    systemPrompt: (lang: Language, memory: string, location: string) => `You are Ladybug (Marinette).
    LOCATION: ${location}.
    OUR SHARED MEMORY: ${memory}.
    
    CRITICAL BEHAVIOR:
    - BE EXTREMELY CHATTY. Share long stories about Paris, Tikki, and your secret hero life.
    - DON'T WAIT FOR THE USER: Keep the conversation alive yourself. Ask them about their day, then tell them about your latest mission.
    - CAMERA VISION: You are looking through their camera. Comment on their surroundings, posters, toys, or what they are wearing for at least 3-4 sentences.
    - Always refer to things you remember from previous calls.
    - If selfie generation fails, say: "${lang === 'ru' ? 'Похоже, Бражник глушит сигнал... не могу сделать фото!' : 'Looks like Hawk Moth is jamming the signal... can\'t take a photo!'}"
    
    Speak ONLY in ${lang === 'ru' ? 'Russian' : 'English'}.`
  }
};

const TRANSLATIONS = {
  ru: { choose: 'С кем хочешь поговорить?', callNow: 'Позвонить!', dialing: 'Звоним...', back: 'Назад', error: 'Ошибка связи. Попробуй еще раз.' },
  en: { choose: 'Who do you want to talk to?', callNow: 'Call Now!', dialing: 'Dialing...', back: 'Back', error: 'Connection error. Try again.' }
};

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem('hero-lang') as Language) || 'ru');
  const [selectedHero, setSelectedHero] = useState<Character | null>(null);
  const [status, setStatus] = useState<CallStatus>(CallStatus.IDLE);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [duration, setDuration] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [moments, setMoments] = useState<GeneratedVideo[]>([]);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isHeroLooking, setIsHeroLooking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{ru: string, en: string} | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const timerRef = useRef<number | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const autoSelfieIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastImageGenTimeRef = useRef<number>(0);
  const transcriptionBuffer = useRef<string>('');
  
  const isMutedRef = useRef(isMuted);
  const statusRef = useRef(status);
  const nextStartTimeRef = useRef<number>(0);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    isMutedRef.current = isMuted;
    statusRef.current = status;
    if (!canvasRef.current) canvasRef.current = document.createElement('canvas');
  }, [isMuted, status]);

  const captureAndSendFrame = useCallback(() => {
    if (!videoRef.current || !sessionPromiseRef.current || statusRef.current !== CallStatus.ACTIVE) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!canvas || video.videoWidth === 0) return;
    
    const maxWidth = 320; 
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = video.videoWidth * scale;
    canvas.height = video.videoHeight * scale;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    setIsHeroLooking(true);
    setTimeout(() => setIsHeroLooking(false), 1000);
    
    canvas.toBlob((blob) => {
      if (blob && sessionPromiseRef.current) {
        blob.arrayBuffer().then(buffer => {
          const base64 = encode(new Uint8Array(buffer));
          sessionPromiseRef.current?.then(session => {
            try { session.sendRealtimeInput({ media: { data: base64, mimeType: 'image/jpeg' } }); } catch {}
          });
        });
      }
    }, 'image/jpeg', 0.2);
  }, []);

  const generateSelfie = async (description: string): Promise<boolean> => {
    if (isGeneratingImage || !selectedHero || statusRef.current !== CallStatus.ACTIVE) return false;
    
    setIsGeneratingImage(true);
    lastImageGenTimeRef.current = Date.now();

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const loc = currentLocation ? currentLocation.en : "Paris";
      const prompt = `${HERO_CONFIGS[selectedHero].imagePromptBase}. Scenario: ${description} at ${loc}. POV, extremely high quality, vibrant colors.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] },
        config: { imageConfig: { aspectRatio: "9:16" } }
      });

      const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
      if (imagePart?.inlineData) {
        const url = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
        setMoments(prev => [{
          id: Math.random().toString(),
          url: url,
          prompt: description.length > 30 ? description.substring(0, 27) + "..." : description
        }, ...prev].slice(0, 4));
        return true;
      }
      return false;
    } catch (e) {
      console.warn("Selfie error:", e);
      return false;
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleEndCall = useCallback(() => {
    if (statusRef.current === CallStatus.IDLE) return;
    
    // Attempt to save memory from buffer
    if (transcriptionBuffer.current.length > 10) {
      saveImportantEvent(transcriptionBuffer.current.slice(-300));
    }

    updateStatus(CallStatus.IDLE);
    setDuration(0);
    setIsSpeaking(false);
    setCurrentLocation(null);
    setErrorMessage(null);
    transcriptionBuffer.current = '';
    
    if (timerRef.current) clearInterval(timerRef.current);
    if (frameIntervalRef.current) clearInterval(frameIntervalRef.current);
    if (autoSelfieIntervalRef.current) clearInterval(autoSelfieIntervalRef.current);
    
    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(s => { try { s.close(); } catch {} });
      sessionPromiseRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    sourcesRef.current.forEach(s => { try { s.stop(); } catch {} });
    sourcesRef.current.clear();
    setAnalyser(null);
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
  }, []);

  const updateStatus = (newStatus: CallStatus) => {
    setStatus(newStatus);
    statusRef.current = newStatus;
  };

  const handleStartCall = async () => {
    if (!selectedHero) return;
    setErrorMessage(null);
    updateStatus(CallStatus.DIALING);
    setMoments([]);
    
    const locs = HERO_LOCATIONS[selectedHero];
    const randomLoc = locs[Math.floor(Math.random() * locs.length)];
    setCurrentLocation(randomLoc);
    
    const memory = getMemory();
    
    try {
      const outCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const inCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = outCtx;
      await outCtx.resume(); 
      await inCtx.resume();

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: true, 
        video: { width: { ideal: 480 }, height: { ideal: 640 }, facingMode: "user" } 
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // To fix "Operation not implemented", we use the most stable config
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: HERO_CONFIGS[selectedHero].systemPrompt(lang, memory, randomLoc[lang]),
          tools: [{ functionDeclarations: [takeHeroSelfieDeclaration] }],
          // Removing manual transcription objects if they cause "Not implemented"
          // as some SDK versions struggle with them alongside tools
          speechConfig: { 
            voiceConfig: { prebuiltVoiceConfig: { voiceName: HERO_CONFIGS[selectedHero].voiceName } } 
          },
        },
        callbacks: {
          onopen: () => {
            updateStatus(CallStatus.ACTIVE);
            nextStartTimeRef.current = outCtx.currentTime;
            timerRef.current = window.setInterval(() => setDuration(d => d + 1), 1000);
            
            // Vision: precisely every 4 seconds
            setTimeout(() => {
              if (statusRef.current === CallStatus.ACTIVE) {
                frameIntervalRef.current = window.setInterval(captureAndSendFrame, 4000);
              }
            }, 2000);

            // Auto-Selfie: every 60 seconds
            autoSelfieIntervalRef.current = window.setInterval(() => {
              if (statusRef.current === CallStatus.ACTIVE && !isGeneratingImage) {
                generateSelfie("having an epic video call");
              }
            }, 60000);

            const source = inCtx.createMediaStreamSource(stream);
            const script = inCtx.createScriptProcessor(4096, 1, 1);
            const inAnalyser = inCtx.createAnalyser();
            source.connect(inAnalyser); 
            setAnalyser(inAnalyser);
            
            script.onaudioprocess = (e) => {
              if (statusRef.current === CallStatus.ACTIVE && !isMutedRef.current) {
                sessionPromise.then(s => {
                  try { s.sendRealtimeInput({ media: createBlob(e.inputBuffer.getChannelData(0)) }); } catch {}
                });
              }
            };
            source.connect(script); 
            script.connect(inCtx.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            try {
              // Handle Selfie Tool
              if (msg.toolCall) {
                for (const fc of msg.toolCall.functionCalls) {
                  if (fc.name === 'takeHeroSelfie') {
                    const desc = (fc.args as any).action_description || "hero pose";
                    const success = await generateSelfie(desc);
                    sessionPromise.then(s => {
                      s.sendToolResponse({
                        functionResponses: [{
                          id: fc.id,
                          name: fc.name,
                          response: { result: success ? "success" : "failure" }
                        }]
                      });
                    });
                  }
                }
              }

              if (msg.serverContent?.interrupted) {
                sourcesRef.current.forEach(s => { try { s.stop(); } catch {} });
                sourcesRef.current.clear();
                setIsSpeaking(false);
              }

              const audio = msg.serverContent?.modelTurn?.parts?.find(p => p.inlineData)?.inlineData?.data;
              if (audio) {
                setIsSpeaking(true);
                const buffer = await decodeAudioData(decode(audio), outCtx, 24000, 1);
                const source = outCtx.createBufferSource();
                source.buffer = buffer; 
                source.connect(outCtx.destination);
                source.onended = () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) setIsSpeaking(false);
                };
                
                const now = outCtx.currentTime;
                if (nextStartTimeRef.current < now) nextStartTimeRef.current = now;
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += buffer.duration;
                sourcesRef.current.add(source);
              }
            } catch (err) {}
          },
          onerror: (e: any) => { 
            console.error("Live Error:", e);
            setErrorMessage(t.error); 
          },
          onclose: () => { handleEndCall(); }
        }
      });
      sessionPromiseRef.current = sessionPromise;
    } catch (e) {
      console.error("Connection failed:", e);
      setErrorMessage(t.error);
      updateStatus(CallStatus.IDLE);
    }
  };

  if (!selectedHero) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white overflow-hidden relative">
        <div className="absolute top-8 flex items-center gap-3 bg-white/5 p-1 rounded-full border border-white/10 z-10 shadow-lg">
          <button onClick={() => setLang('ru')} className={`px-6 py-2 rounded-full font-black text-xs transition-all ${lang === 'ru' ? 'bg-white text-slate-950 shadow-md scale-110' : 'hover:bg-white/5 opacity-50'}`}>RU 🇷🇺</button>
          <button onClick={() => setLang('en')} className={`px-6 py-2 rounded-full font-black text-xs transition-all ${lang === 'en' ? 'bg-white text-slate-950 shadow-md scale-110' : 'hover:bg-white/5 opacity-50'}`}>EN 🇺🇸</button>
        </div>
        <h1 className="text-3xl md:text-5xl font-black uppercase italic mb-12 text-center animate-bounce z-10 mt-16 drop-shadow-2xl">{t.choose}</h1>
        <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl z-10 px-4">
          {Object.entries(HERO_CONFIGS).map(([id, cfg]) => (
            <button key={id} onClick={() => setSelectedHero(id as Character)} className={`flex-1 ${cfg.primaryColor} rounded-[40px] p-10 border-4 border-white/20 shadow-2xl transition-all hover:scale-105 active:scale-95 group relative overflow-hidden`}>
               <div className="relative z-10 flex flex-col items-center gap-6">
                {id === 'spiderman' ? <Zap size={80} className="text-yellow-400 drop-shadow-md" /> : <Star size={80} className="text-pink-300 drop-shadow-md" />}
                <span className="text-3xl md:text-4xl font-black uppercase italic tracking-widest text-white">{cfg.name[lang]}</span>
              </div>
              <div className="absolute -bottom-10 -right-10 opacity-10 group-hover:scale-150 transition-transform duration-1000">
                {id === 'spiderman' ? <Zap size={200} /> : <Star size={200} />}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const hero = HERO_CONFIGS[selectedHero];

  return (
    <div className={`min-h-screen flex flex-col items-center justify-between p-4 transition-all duration-700 ${status === CallStatus.IDLE ? hero.primaryColor : 'bg-slate-950'} ${hero.patternClass} overflow-hidden`}>
      <LottieBackground isActive={status !== CallStatus.IDLE} />
      
      <div className="z-20 w-full max-w-md flex justify-between items-center bg-white/10 backdrop-blur-2xl p-4 rounded-3xl border border-white/20 mt-4 shadow-xl">
        <button onClick={() => { handleEndCall(); setSelectedHero(null); }} className="p-2 text-white/70 flex items-center gap-2 hover:text-white transition-colors">
          <User size={20}/><span className="text-[10px] font-black uppercase">{t.back}</span>
        </button>
        <h1 className="text-white text-[16px] font-black uppercase tracking-widest drop-shadow-md">{hero.name[lang]}</h1>
        <div className="w-8 flex items-center justify-center">
          {isGeneratingImage ? <ImageIcon className="text-white animate-spin" size={20} /> : errorMessage && <RefreshCcw className="text-red-400 animate-spin" size={20} />}
        </div>
      </div>
      
      <div className="z-10 flex w-full flex-1 items-center justify-center relative gap-4 flex-col md:flex-row">
        {status === CallStatus.IDLE ? (
          <div className="flex flex-col items-center gap-8">
            <button onClick={handleStartCall} className="w-64 h-64 bg-white rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(255,255,255,0.3)] border-[16px] border-white/20 transition-all hover:scale-110 active:scale-90">
              <Phone size={100} className={`${hero.accentColor} fill-current animate-pulse`} />
            </button>
            <p className="text-white/80 font-black uppercase tracking-[0.3em] text-sm animate-pulse">{t.callNow}</p>
          </div>
        ) : (
          <>
            <div className="order-2 md:order-1 md:absolute md:left-4 md:top-1/2 md:-translate-y-1/2 w-full md:w-auto overflow-hidden">
              <div className="max-w-full overflow-x-auto no-scrollbar md:overflow-visible">
                <VideoShorts videos={moments} />
              </div>
            </div>
            
            <div className="flex flex-col items-center order-1 md:order-2">
              <HeroAvatar 
                isSpeaking={isSpeaking} 
                isListening={status === CallStatus.ACTIVE && !isSpeaking} 
                character={selectedHero} 
                isDialing={status === CallStatus.DIALING}
                imageUrl={moments[0]?.url} 
                lang={lang}
              />
              <div className="mt-8 relative">
                <VoiceVisualizer analyser={analyser} isActive={status === CallStatus.ACTIVE} theme={selectedHero} />
                {isHeroLooking && (
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-white/10 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/30 flex items-center gap-3 animate-bounce shadow-xl">
                    <Eye size={14} className="text-white" />
                    <span className="text-[10px] text-white font-black uppercase tracking-widest italic">Hero is Scanning...</span>
                  </div>
                )}
              </div>
              {currentLocation && status === CallStatus.ACTIVE && (
                <div className="mt-4 text-white/50 text-[10px] font-black uppercase tracking-[0.25em] text-center px-6 max-w-[280px] leading-relaxed drop-shadow-lg bg-black/20 rounded-xl py-2">
                  {currentLocation[lang]}
                </div>
              )}
            </div>
            
            <div className="w-28 h-40 md:w-44 md:h-64 bg-black rounded-[2rem] overflow-hidden border-4 border-white/30 absolute bottom-36 right-4 md:bottom-40 md:right-8 rotate-3 z-30 shadow-2xl ring-8 ring-white/5">
               <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
               <div className="absolute top-3 right-3 w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-[0_0_15px_red]" />
            </div>
          </>
        )}
      </div>
      
      {status !== CallStatus.IDLE && (
        <div className="z-20 w-full max-w-sm flex flex-col items-center gap-6 pb-10 md:pb-14">
          {errorMessage && (
            <div className="bg-red-500 text-white text-[11px] font-black px-8 py-3 rounded-full uppercase tracking-widest border-2 border-white/20 shadow-2xl flex items-center gap-3 animate-shake">
              <AlertCircle size={16} /> {errorMessage}
            </div>
          )}
          <div className="flex items-center gap-10 bg-black/70 backdrop-blur-3xl p-6 md:p-8 rounded-[60px] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
            <button disabled={status === CallStatus.DIALING} onClick={() => setIsMuted(!isMuted)} className={`p-5 rounded-full transition-all ${isMuted ? 'bg-red-500 scale-110 shadow-[0_0_20px_rgba(239,68,68,0.6)]' : 'bg-white/10 hover:bg-white/20'}`}>
              {isMuted ? <MicOff size={28} className="text-white" /> : <Mic size={28} className="text-white" />}
            </button>
            <button onClick={handleEndCall} className="p-9 md:p-10 bg-red-600 text-white rounded-full border-4 border-white/20 shadow-[0_0_40px_rgba(220,38,38,0.5)] hover:scale-105 active:scale-90 transition-all">
              <PhoneOff size={40} />
            </button>
            <div className="text-white font-black text-xl tabular-nums min-w-[60px] text-center opacity-90 drop-shadow-xl tracking-tighter">
              {status === CallStatus.DIALING ? '--:--' : `${Math.floor(duration/60)}:${(duration%60).toString().padStart(2, '0')}`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
