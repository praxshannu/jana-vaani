// The home page: the animation, then a way into the app. The words on the phone are kept to what
// the app really does, and the sample is a record from data/records.json that is not demo data.
import { Activity, Mic, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import records from '../../../data/records.json';
import { apiHealth } from '../../lib/janaVaani';
import { CinematicHero } from './Hero';

const PHONE = '+91 7965865447';
const sample = records.find((r) => r.id === 'doc-rti-fee')!;

export default function Landing() {
  const [count, setCount] = useState(records.length);
  useEffect(() => {
    apiHealth()
      .then((health) => setCount(health.records))
      .catch(() => {});
  }, []);

  return (
    <div className="landing w-full min-h-screen bg-background overflow-x-clip">
      <a href="#ask" className="floating-skip-btn">
        ప్రశ్న అడగండి · Open Chat →
      </a>
      <CinematicHero
        brandName="Jana Vaani"
        tagline1="Ask your government,"
        tagline2="in your own voice."
        cardHeading="Records, verified."
        cardDescription={
          <>
            <span className="text-white font-semibold">Jana Vaani (జనవాణి)</span> searches government records, checks
            every number before it replies, and answers in Telugu, English, Hindi, and Tenglish.
          </>
        }
        metricValue={count}
        metricLabel="Indexed Records"
        phoneEyebrow="Live Records"
        sampleText={sample.text.split(' (')[0]}
        sampleSource="G.O.Ms.No.454 · Government of Andhra Pradesh"
        ctaHeading="Ready to ask?"
        ctaDescription="Speak or type in Telugu, English, Hindi, or Tenglish. Independent student prototype, not a government service. Some village figures are demo data."
        primaryCta={{ sublabel: 'Start Asking', label: 'Open Jana Vaani', href: '#ask', icon: <Mic size={26} aria-hidden /> }}
        secondaryCta={{ sublabel: 'Official Data', label: 'View API Health', href: '/api/health', target: '_blank', icon: <Activity size={22} aria-hidden /> }}
        callCta={{ sublabel: 'Call Agent', label: PHONE, href: `tel:${PHONE.replace(/ /g, '')}`, icon: <Phone size={22} aria-hidden /> }}
        showDitherWave
        scrollDistancePx={2800}
      />
    </div>
  );
}
