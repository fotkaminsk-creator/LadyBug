
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { CallStatus, TranscriptionEntry, LadybugLocation } from './types';
import { createBlob, decode, decodeAudioData, encode } from './utils/audioUtils';
import { LadybugAvatar } from './components/LadybugAvatar';
import { TranscriptionDisplay } from './components/TranscriptionDisplay';
import { VoiceVisualizer } from './components/VoiceVisualizer';
import { LottieBackground } from './components/LottieBackground';
import { Phone, PhoneOff, Mic, MicOff, Star, MapPin, Download, HelpCircle } from 'lucide-react';

const LOCATIONS: LadybugLocation[] = [
  {
    id: 'lb-1',
    name: 'Крыши Парижа',
    description: 'Наблюдаю за закатом.',
    imageUrl: 'imeg/1.png',
    contextPrompt: 'На фото ты крупным планом на фоне заката. Твое лицо спокойное и доброе.'
  },
  {
    id: 'lb-2',
    name: 'Пекарня',
    description: 'В гостях у родителей.',
    imageUrl: 'imeg/2.png',
    contextPrompt: 'Ты в пекарне и держишь в руках теплый французский багет.'
  },
  {
    id: 'lb-3',
    name: 'Эйфелева башня',
    description: 'Главный символ города.',
    imageUrl: 'imeg/3.png',
    contextPrompt: 'Ты сидишь на крыше, а позади тебя — Эйфелева башня в лучах солнца.'
  },
  {
    id: 'lb-4',
    name: 'Сад Тюильри',
    description: 'Прогулка в парке.',
    imageUrl: 'imeg/4.png',
    contextPrompt: 'Ты стоишь рядом с красивым фонтаном в центре Парижа.'
  },
  {
    id: 'lb-5',
    name: 'Лувр',
    description: 'Защита музея.',
    imageUrl: 'imeg/5.png',
    contextPrompt: 'Ты стоишь в решительной позе перед стеклянной пирамидой Лувра.'
  },
  {
    id: 'lb-6',
    name: 'Гран-Пале',
    description: 'Патруль дворца.',
    imageUrl: 'imeg/6.png',
    contextPrompt: 'Ты стоишь перед великолепным зданием с куполом. Поза уверенная.'
  },
  {
    id: 'lb-7',
    name: 'Коллеж',
    description: 'Тайная миссия в школе.',
    imageUrl: 'imeg/7.png',
    contextPrompt: 'Ты находишься внутри здания с арками, ведешь себя скрытно.'
  },
  {
    id: 'lb-8',
    name: 'Площадь Согласия',
    description: 'У обелиска.',
    imageUrl: 'imeg/8.png',
    contextPrompt: 'Ты стоишь перед высоким каменным обелиском с иероглифами.'
  },
  {
    id: 'lb-9',
    name: 'Штаб Леди Баг',
    description: 'Контроль города.',
    imageUrl: 'imeg/9.png',
    contextPrompt: 'Ты в комнате с синими экранами и мониторами, следишь за порядком.'
  },
  {
    id: 'lb-10',
    name: 'Вечерний Париж',
    description: 'Вид на город.',
    imageUrl: 'imeg/10.png',
    contextPrompt: 'Ты в полный рост на фоне розового закатного неба над домами.'
  }
];

const getSystemInstruction = (location: LadybugLocation) => `
Ты — Леди Баг. Твой голос добрый и радостный. 
Ты общаешься с ребенком по видеосвязи.

ТЫ СЕЙЧАС: ${location.name}.
ОБСТАНОВКА НА ФОТО: ${location.contextPrompt}

ИНСТРУКЦИЯ:
1. Приветствие: "Привет! Это Леди Баг! Как я рада, что ты позвонил(а)! Я как раз сейчас ${location.name}!".
2. Визуализация: Обязательно скажи что-то о том, что на картинке (багет, башня, мониторы), чтобы ребенок верил, что ты там.
3. Стиль: Будь супергероем-подругой. Спрашивай о хороших поступках ребенка.
4. Фразы: "Чудесная Леди Баг!", "Тикки, давай!", "Супер-шанс!".
5. Язык: Только русский. Ответы короткие.
`;

const App: React.FC = () => {
  const [status, setStatus] = useState<CallStatus>(CallStatus.IDLE);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptionEntry[]>([]);
  const [duration, setDuration] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [currentLocation, setCurrentLocation] = useState<LadybugLocation>(LOCATIONS[0]);
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const timerRef = useRef<number | null>(null);

  const statusRef = useRef(status);
  const isMutedRef = useRef(isMuted);
  const currentInputTranscription = useRef('');
  const currentOutputTranscription = useRef('');

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const startTimer = () => {
    setDuration(0);
    timerRef.current = window.setInterval(() => {
      setDuration(prev => prev + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleEndCall = useCallback(async () => {
    setStatus(CallStatus.IDLE);
    stopTimer();
    
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch(e) {}
    });
    sourcesRef.current.clear();
    
    if (inputAudioContextRef.current) {
      try { await inputAudioContextRef.current.close(); } catch(e) {}
    }
    if (outputAudioContextRef.current) {
      try { await outputAudioContextRef.current.close(); } catch(e) {}
    }
    
    if (sessionPromiseRef.current) {
      const session = await sessionPromiseRef.current;
      session.close();
    }
    
    inputAudioContextRef.current = null;
    outputAudioContextRef.current = null;
    sessionPromiseRef.current = null;
    setTranscript([]);
    nextStartTimeRef.current = 0;
    setAnalyser(null);
    setIsSpeaking(false);
  }, []);

  const handleStartCall = async () => {
    const randomIndex = Math.floor(Math.random() * LOCATIONS.length);
    const randomLoc = LOCATIONS[randomIndex];
    setCurrentLocation(randomLoc);
    setStatus(CallStatus.DIALING);
    
    setTimeout(async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        const outputNode = outputAudioContextRef.current.createGain();
        outputNode.connect(outputAudioContextRef.current.destination);

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const inputAnalyser = inputAudioContextRef.current.createAnalyser();
        inputAnalyser.fftSize = 256;
        setAnalyser(inputAnalyser);

        const sessionPromise = ai.live.connect({
          model: 'gemini-2.5-flash-native-audio-preview-12-2025',
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: getSystemInstruction(randomLoc),
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
          callbacks: {
            onopen: () => {
              setStatus(CallStatus.ACTIVE);
              startTimer();
              
              const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
              const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
              source.connect(inputAnalyser);
              
              scriptProcessor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = createBlob(inputData);
                sessionPromise.then((session) => {
                  if (statusRef.current === CallStatus.ACTIVE && !isMutedRef.current) {
                    session.sendRealtimeInput({ media: pcmBlob });
                  }
                });
              };
              source.connect(scriptProcessor);
              scriptProcessor.connect(inputAudioContextRef.current!.destination);

              sessionPromise.then((session) => {
                session.sendRealtimeInput({ 
                  media: { 
                    data: encode(new Uint8Array(3200).fill(0)),
                    mimeType: 'audio/pcm;rate=16000' 
                  } 
                });
              });
            },
            onmessage: async (message: LiveServerMessage) => {
              const audioData = message.serverContent?.modelTurn?.parts?.find(p => p.inlineData)?.inlineData?.data;
              if (audioData) {
                setIsSpeaking(true);
                const ctx = outputAudioContextRef.current!;
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
                const source = ctx.createBufferSource();
                source.buffer = buffer;
                source.connect(outputNode);
                source.onended = () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) setIsSpeaking(false);
                };
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += buffer.duration;
                sourcesRef.current.add(source);
              }
              if (message.serverContent?.inputTranscription) currentInputTranscription.current += message.serverContent.inputTranscription.text;
              if (message.serverContent?.outputTranscription) currentOutputTranscription.current += message.serverContent.outputTranscription.text;
              if (message.serverContent?.turnComplete) {
                const userText = currentInputTranscription.current.trim();
                const lbText = currentOutputTranscription.current.trim();
                if (userText || lbText) {
                  setTranscript(prev => [
                    ...prev,
                    ...(userText ? [{ role: 'user' as const, text: userText }] : []),
                    ...(lbText ? [{ role: 'ladybug' as const, text: lbText }] : [])
                  ]);
                }
                currentInputTranscription.current = '';
                currentOutputTranscription.current = '';
              }
              if (message.serverContent?.interrupted) {
                sourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
                setIsSpeaking(false);
              }
            },
            onerror: (e) => { console.error('API Error:', e); handleEndCall(); },
            onclose: () => handleEndCall(),
          },
        });
        sessionPromiseRef.current = sessionPromise;
      } catch (error) {
        console.error('Start call error:', error);
        setStatus(CallStatus.IDLE);
      }
    }, 1500);
  };

  return (
    <div className={`min-h-screen flex flex-col items-center justify-between p-4 font-sans overflow-hidden transition-all duration-1000 ${status === CallStatus.IDLE ? 'bg-rose-50' : 'bg-red-950'}`}>
      
      {/* Background Media - Always Bottom Layer */}
      <LottieBackground isActive={status !== CallStatus.IDLE} />
      
      {status !== CallStatus.IDLE && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          <img src={currentLocation.imageUrl} alt="Background" className="w-full h-full object-cover opacity-20 blur-3xl scale-110" />
          <div className="absolute inset-0 bg-gradient-to-b from-red-950/80 via-transparent to-black" />
        </div>
      )}

      {/* Top Status Bar */}
      <div className="z-10 w-full flex justify-between items-center max-w-md bg-white/10 backdrop-blur-2xl px-4 py-2 rounded-2xl border border-white/20 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2 rounded-xl border border-white/30 shadow-lg">
            < Star className="text-white fill-white w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h1 className="text-white text-xs font-black uppercase tracking-widest">Леди Баг Онлайн</h1>
            {status === CallStatus.ACTIVE && (
               <div className="flex items-center gap-1">
                 <MapPin size={10} className="text-red-400" />
                 <span className="text-white/80 text-[10px] font-bold uppercase truncate max-w-[120px]">{currentLocation.name}</span>
               </div>
            )}
          </div>
        </div>
        {status === CallStatus.ACTIVE && (
          <div className="text-white font-mono text-xs bg-black/40 px-3 py-1 rounded-full border border-white/10">
            {formatDuration(duration)}
          </div>
        )}
      </div>

      {/* Hero Content */}
      <div className="z-10 flex flex-col items-center gap-4 w-full max-w-md flex-1 justify-center py-4">
        {status === CallStatus.IDLE ? (
          <div className="flex flex-col items-center gap-10 text-center animate-in fade-in zoom-in duration-700">
            <div className="relative group">
              <div className="absolute -inset-12 bg-red-600 rounded-full blur-3xl opacity-25 group-hover:opacity-50 transition-all duration-700"></div>
              <button 
                onClick={handleStartCall}
                className="relative w-48 h-48 bg-white rounded-full flex items-center justify-center hover:scale-110 transition-all duration-500 shadow-[0_20px_60px_rgba(225,29,72,0.4)] border-[12px] border-red-50 active:scale-95"
              >
                <Phone className="w-16 h-16 text-red-600 fill-red-600 animate-bounce" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-red-700 text-3xl font-black uppercase tracking-tight drop-shadow-sm">Позвонить!</h2>
                <p className="text-gray-500 font-bold text-sm bg-white/80 px-4 py-1 rounded-full shadow-sm inline-block">Твоя героиня ждёт звонка</p>
              </div>
              
              {/* Install Tip Button */}
              <div>
                <button 
                  onClick={() => setShowInstallHelp(!showInstallHelp)}
                  className="flex items-center gap-2 mx-auto text-[10px] font-black uppercase text-red-400 hover:text-red-600 transition-colors"
                >
                  <Download size={12} />
                  <span>Как установить на телефон?</span>
                </button>
              </div>

              {showInstallHelp && (
                <div className="bg-white p-4 rounded-2xl shadow-lg text-left text-xs text-gray-600 max-w-[280px] animate-in slide-in-from-top-2 border border-red-100">
                  <p className="font-bold text-red-600 mb-2 flex items-center gap-1">
                    <HelpCircle size={14} /> Инструкция для Android:
                  </p>
                  <ol className="list-decimal list-inside space-y-1 font-medium">
                    <li>Нажми на <b>три точки (⋮)</b> в углу Chrome.</li>
                    <li>Выбери <b>«Установить приложение»</b>.</li>
                    <li>Или <b>«Добавить на гл. экран»</b>.</li>
                  </ol>
                  <button 
                    onClick={() => setShowInstallHelp(false)}
                    className="w-full mt-3 py-1.5 bg-gray-100 rounded-lg font-bold text-gray-500 hover:bg-gray-200"
                  >
                    Понятно
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-6 animate-in fade-in duration-500">
            <LadybugAvatar 
              isSpeaking={isSpeaking} 
              isListening={status === CallStatus.ACTIVE && !isSpeaking} 
              imageUrl={currentLocation.imageUrl}
            />
            
            {status === CallStatus.ACTIVE && (
              <div className="w-full flex flex-col items-center gap-4 max-w-[320px] px-4">
                <TranscriptionDisplay entries={transcript} />
                <VoiceVisualizer analyser={analyser} isActive={status === CallStatus.ACTIVE} />
              </div>
            )}
            
            {status === CallStatus.DIALING && (
              <div className="flex flex-col items-center gap-5">
                <div className="w-14 h-14 border-[6px] border-white/10 border-t-red-500 rounded-full animate-spin shadow-lg" />
                <span className="text-white text-sm font-black uppercase tracking-[0.3em] animate-pulse">Соединение...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Control Buttons (Mobile Optimized) */}
      {status !== CallStatus.IDLE && (
        <div className="z-20 w-full max-w-sm flex justify-center pb-10">
          <div className="flex items-center gap-8 bg-black/30 backdrop-blur-3xl px-8 py-5 rounded-[48px] border border-white/10 shadow-2xl">
            <div className="flex flex-col items-center gap-2">
              <button 
                onClick={() => setIsMuted(!isMuted)}
                className={`p-5 rounded-full transition-all duration-300 transform active:scale-90 ${isMuted ? 'bg-red-500 text-white shadow-lg' : 'bg-white/10 text-white border border-white/20'}`}
              >
                {isMuted ? <MicOff size={28} /> : <Mic size={28} />}
              </button>
              <span className="text-white/40 text-[9px] font-black uppercase tracking-widest">{isMuted ? 'Вкл' : 'Выкл'}</span>
            </div>
            
            <div className="flex flex-col items-center gap-2">
              <button 
                onClick={handleEndCall}
                className="group p-8 bg-red-600 text-white rounded-full hover:bg-red-500 hover:scale-110 transition-all duration-300 shadow-[0_20px_50px_rgba(220,38,38,0.5)] border-4 border-white/30 active:scale-90"
              >
                <PhoneOff size={36} />
              </button>
              <span className="text-white text-[10px] font-black uppercase tracking-widest mt-1">Отбой</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
