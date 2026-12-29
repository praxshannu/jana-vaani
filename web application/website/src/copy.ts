import type { Language } from "./types";

export const LANGUAGE_OPTIONS: Array<{ id: Language; label: string }> = [
  { id: "te", label: "తెలుగు" },
  { id: "en", label: "English" },
  { id: "hi", label: "हिन्दी" },
  { id: "tenglish", label: "Tenglish" },
];

export const GREETING_BY_LANG: Record<Language, string> = {
  te: "నమస్తే! నేను జనవాణి. ప్రభుత్వ పనులు, నిధులు, పథకాలు లేదా సమాచార హక్కు గురించి అడగండి.",
  en: "Namaste! I am Jana Vaani. Ask me about government works, money, schemes or your right to information.",
  hi: "नमस्ते! मैं जन वाणी हूँ। सरकारी काम, खर्च, योजनाओं या सूचना के अधिकार के बारे में पूछिए।",
  tenglish:
    "నమస్తే! నేను Jana Vaani. Government works, funds, schemes లేదా RTI గురించి అడగండి.",
};

export const OUT_OF_SCOPE_BY_LANG: Record<Language, string> = {
  te: "నేను ప్రభుత్వ రికార్డులు, పనులు, పథకాలు, సమాచార హక్కు విషయాల్లో మాత్రమే సహాయం చేస్తాను.",
  en: "I can only help with government records, works, schemes and the right to information.",
  hi: "मैं केवल सरकारी रिकॉर्ड, काम, योजनाओं और सूचना के अधिकार में मदद करती हूँ।",
  tenglish:
    "నేను government records, works, schemes, RTI విషయాల్లో మాత్రమే help చేస్తాను.",
};

export const ERROR_BY_LANG: Record<Language, string> = {
  te: "ఏదో పొరపాటు జరిగింది. దయచేసి మళ్ళీ ప్రయత్నించండి.",
  en: "Something went wrong. Please try again.",
  hi: "कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।",
  tenglish: "ఏదో problem వచ్చింది. Please మళ్ళీ try చేయండి.",
};

export const UI_LABELS: Record<
  Language,
  {
    planned: string;
    spent: string;
    balance: string;
    lastChecked: string;
    carry: string;
    call: string;
    whatsapp: string;
    placeholder: string;
    send: string;
    voiceReply: string;
    recording: string;
    transcribing: string;
    micDenied: string;
    micUnsupported: string;
    transcribeError: string;
    ttsError: string;
    mockModeHint: string;
    recordsUpdated: string;
    disclaimer: string;
    demoBadge: string;
    openSource: string;
    quickPrompts: string[];
  }
> = {
  te: {
    planned: "మంజూరు",
    spent: "ఖర్చు",
    balance: "మిగిలింది",
    lastChecked: "చివరిసారి తనిఖీ",
    carry: "తీసుకెళ్ళండి",
    call: "కాల్ చేయండి",
    whatsapp: "WhatsApp లో పంపండి",
    placeholder: "మీ ప్రశ్నను ఇక్కడ టైప్ చేయండి...",
    send: "పంపండి",
    voiceReply: "వాయిస్ సమాధానం",
    recording: "వింటున్నాను... ఆపడానికి మళ్ళీ నొక్కండి",
    transcribing: "మాటను టెక్స్ట్‌గా మారుస్తున్నాము...",
    micDenied: "మైక్ అనుమతి దొరకలేదు. దయచేసి మీ ప్రశ్నను టైప్ చేయండి.",
    micUnsupported: "ఈ బ్రౌజర్‌లో వాయిస్ రికార్డింగ్ లేదు. దయచేసి టైప్ చేయండి.",
    transcribeError: "వాయిస్‌ను చదవలేకపోయాము. దయచేసి మళ్ళీ ప్రయత్నించండి లేదా టైప్ చేయండి.",
    ttsError: "వాయిస్ ప్లే కాలేదు, కానీ పైన సమాధానం చదవవచ్చు.",
    mockModeHint: "Mock Mode",
    recordsUpdated: "Records last updated",
    disclaimer:
      "Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.",
    demoBadge: "DEMO DATA",
    openSource: "ఆధారం చూడండి",
    quickPrompts: [
      "మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?",
      "RTI ki fee entha?",
      "Bridge ki entha kharchu?",
    ],
  },
  en: {
    planned: "Planned",
    spent: "Spent",
    balance: "Balance",
    lastChecked: "Last checked",
    carry: "What to carry",
    call: "Call Office",
    whatsapp: "Share on WhatsApp",
    placeholder: "Type your question here...",
    send: "Send",
    voiceReply: "Voice reply",
    recording: "Listening... tap to stop",
    transcribing: "Converting voice to text...",
    micDenied: "Microphone permission was denied. Please type your question.",
    micUnsupported: "Voice recording is not supported here. Please type instead.",
    transcribeError: "Could not understand the audio. Please try again or type.",
    ttsError: "Voice reply could not play. Text reply is shown above.",
    mockModeHint: "Mock Mode",
    recordsUpdated: "Records last updated",
    disclaimer:
      "Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.",
    demoBadge: "DEMO DATA",
    openSource: "View source",
    quickPrompts: [
      "How much was spent on our village road?",
      "How long do they have to reply to an RTI?",
      "How much was spent on the bridge?",
    ],
  },
  hi: {
    planned: "स्वीकृत",
    spent: "खर्च",
    balance: "शेष",
    lastChecked: "आखिरी जाँच",
    carry: "साथ ले जाएँ",
    call: "कॉल करें",
    whatsapp: "WhatsApp पर भेजें",
    placeholder: "अपना सवाल यहाँ लिखें...",
    send: "भेजें",
    voiceReply: "आवाज़ में जवाब",
    recording: "सुन रही हूँ... रोकने के लिए फिर दबाएँ",
    transcribing: "आवाज़ को टेक्स्ट में बदल रहे हैं...",
    micDenied: "माइक की अनुमति नहीं मिली। कृपया अपना सवाल टाइप करें।",
    micUnsupported: "यहाँ वॉइस रिकॉर्डिंग उपलब्ध नहीं है। कृपया टाइप करें।",
    transcribeError: "आवाज़ समझ नहीं आई। कृपया फिर कोशिश करें या टाइप करें।",
    ttsError: "आवाज़ चल नहीं सकी, लेकिन आप ऊपर जवाब पढ़ सकते हैं।",
    mockModeHint: "Mock Mode",
    recordsUpdated: "Records last updated",
    disclaimer:
      "Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.",
    demoBadge: "DEMO DATA",
    openSource: "स्रोत देखें",
    quickPrompts: [
      "हमारे गाँव की सड़क पर कितना खर्च हुआ?",
      "How long do they have to reply to an RTI?",
      "पुल पर कितना खर्च हुआ?",
    ],
  },
  tenglish: {
    planned: "Planned",
    spent: "Spent",
    balance: "Balance",
    lastChecked: "Last checked",
    carry: "Carry చేయండి",
    call: "Call చేయండి",
    whatsapp: "WhatsApp లో Share చేయండి",
    placeholder: "Meeru adagalsindi ikkada type cheyandi...",
    send: "Send",
    voiceReply: "Voice reply",
    recording: "Listening... stop cheyadaniki tap cheyandi",
    transcribing: "Voice ni text ga marchutunnam...",
    micDenied: "Mic permission raledu. Please mee question type cheyandi.",
    micUnsupported: "Ee browser lo voice recording ledu. Please type cheyandi.",
    transcribeError: "Voice artham kaledu. Please try again or type cheyandi.",
    ttsError: "Voice play kaledu, kani reply paina kanipistundi.",
    mockModeHint: "Mock Mode",
    recordsUpdated: "Records last updated",
    disclaimer:
      "Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.",
    demoBadge: "DEMO DATA",
    openSource: "Source chudandi",
    quickPrompts: [
      "Maa ooru road ki entha kharchu chesaru?",
      "RTI ki fee entha?",
      "Bridge ki entha kharchu?",
    ],
  },
};

export function formatINR(value: number): string {
  const isNeg = value < 0;
  const absStr = Math.abs(value).toString();
  const [intPart, decPart] = absStr.split(".");
  let formatted = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    formatted = `${rest},${lastThree}`;
  }
  const full = decPart !== undefined ? `${formatted}.${decPart}` : formatted;
  return `${isNeg ? "-" : ""}₹${full}`;
}
