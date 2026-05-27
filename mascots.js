const MASCOTS = {
  star: (size = 120) => `
    <svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Star body -->
      <path d="M60 5 L73 42 L112 42 L80 65 L90 102 L60 80 L30 102 L40 65 L8 42 L47 42 Z" fill="#FFD43B" stroke="#FFA94D" stroke-width="2"/>
      <!-- Cheeks -->
      <ellipse cx="42" cy="62" rx="8" ry="6" fill="#FFB3B3" opacity="0.6"/>
      <ellipse cx="78" cy="62" rx="8" ry="6" fill="#FFB3B3" opacity="0.6"/>
      <!-- Eyes -->
      <ellipse cx="48" cy="52" rx="5" ry="6" fill="#2D3436"/>
      <ellipse cx="72" cy="52" rx="5" ry="6" fill="#2D3436"/>
      <!-- Eye shine -->
      <circle cx="50" cy="50" r="2" fill="white"/>
      <circle cx="74" cy="50" r="2" fill="white"/>
      <!-- Smile -->
      <path d="M48 66 Q60 78 72 66" stroke="#2D3436" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    </svg>`,

  fox: (size = 120) => `
    <svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Ears -->
      <path d="M25 15 L35 50 L15 45 Z" fill="#FF8C42" stroke="#E67332" stroke-width="1.5"/>
      <path d="M95 15 L85 50 L105 45 Z" fill="#FF8C42" stroke="#E67332" stroke-width="1.5"/>
      <!-- Inner ears -->
      <path d="M27 25 L34 47 L20 43 Z" fill="#FFB380"/>
      <path d="M93 25 L86 47 L100 43 Z" fill="#FFB380"/>
      <!-- Head -->
      <ellipse cx="60" cy="65" rx="38" ry="35" fill="#FF8C42"/>
      <!-- Face patch -->
      <ellipse cx="60" cy="72" rx="25" ry="22" fill="white"/>
      <!-- Eyes -->
      <ellipse cx="45" cy="58" rx="5" ry="6" fill="#2D3436"/>
      <ellipse cx="75" cy="58" rx="5" ry="6" fill="#2D3436"/>
      <!-- Eye shine -->
      <circle cx="47" cy="56" r="2" fill="white"/>
      <circle cx="77" cy="56" r="2" fill="white"/>
      <!-- Nose -->
      <ellipse cx="60" cy="70" rx="5" ry="3.5" fill="#2D3436"/>
      <!-- Nose shine -->
      <ellipse cx="58" cy="69" rx="1.5" ry="1" fill="#636e72" opacity="0.5"/>
      <!-- Smile -->
      <path d="M52 76 Q60 84 68 76" stroke="#2D3436" stroke-width="2" fill="none" stroke-linecap="round"/>
      <!-- Cheeks -->
      <ellipse cx="38" cy="70" rx="6" ry="4" fill="#FFB3B3" opacity="0.5"/>
      <ellipse cx="82" cy="70" rx="6" ry="4" fill="#FFB3B3" opacity="0.5"/>
    </svg>`,

  hedgehog: (size = 100) => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Spikes -->
      <ellipse cx="50" cy="50" rx="40" ry="35" fill="#8B6914"/>
      <circle cx="20" cy="30" r="8" fill="#A07818"/>
      <circle cx="35" cy="18" r="9" fill="#A07818"/>
      <circle cx="55" cy="14" r="9" fill="#A07818"/>
      <circle cx="75" cy="18" r="8" fill="#A07818"/>
      <circle cx="85" cy="32" r="8" fill="#A07818"/>
      <circle cx="88" cy="50" r="7" fill="#A07818"/>
      <circle cx="12" cy="48" r="7" fill="#A07818"/>
      <!-- Face -->
      <ellipse cx="50" cy="60" rx="28" ry="25" fill="#D4A056"/>
      <!-- Belly -->
      <ellipse cx="50" cy="68" rx="18" ry="14" fill="#F5DEB3"/>
      <!-- Eyes -->
      <circle cx="40" cy="52" r="4" fill="#2D3436"/>
      <circle cx="60" cy="52" r="4" fill="#2D3436"/>
      <!-- Eye shine -->
      <circle cx="41.5" cy="50.5" r="1.5" fill="white"/>
      <circle cx="61.5" cy="50.5" r="1.5" fill="white"/>
      <!-- Nose -->
      <ellipse cx="50" cy="60" rx="4" ry="3" fill="#2D3436"/>
      <!-- Smile -->
      <path d="M43 65 Q50 72 57 65" stroke="#2D3436" stroke-width="2" fill="none" stroke-linecap="round"/>
      <!-- Cheeks -->
      <ellipse cx="34" cy="60" rx="5" ry="3.5" fill="#FFB3B3" opacity="0.5"/>
      <ellipse cx="66" cy="60" rx="5" ry="3.5" fill="#FFB3B3" opacity="0.5"/>
    </svg>`,

  octopus: (size = 120) => `
    <svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Tentacles -->
      <path d="M20 70 Q15 90 22 105" stroke="#7C6DD8" stroke-width="8" stroke-linecap="round" fill="none"/>
      <path d="M35 78 Q28 95 32 110" stroke="#7C6DD8" stroke-width="8" stroke-linecap="round" fill="none"/>
      <path d="M50 82 Q48 100 45 115" stroke="#7C6DD8" stroke-width="8" stroke-linecap="round" fill="none"/>
      <path d="M70 82 Q72 100 75 115" stroke="#7C6DD8" stroke-width="8" stroke-linecap="round" fill="none"/>
      <path d="M85 78 Q92 95 88 110" stroke="#7C6DD8" stroke-width="8" stroke-linecap="round" fill="none"/>
      <path d="M100 70 Q105 90 98 105" stroke="#7C6DD8" stroke-width="8" stroke-linecap="round" fill="none"/>
      <!-- Body -->
      <ellipse cx="60" cy="50" rx="42" ry="38" fill="#9B8CE8"/>
      <!-- Belly highlight -->
      <ellipse cx="60" cy="55" rx="28" ry="22" fill="#B8ACF0" opacity="0.6"/>
      <!-- Eyes -->
      <ellipse cx="43" cy="45" rx="7" ry="8" fill="white"/>
      <ellipse cx="77" cy="45" rx="7" ry="8" fill="white"/>
      <ellipse cx="45" cy="46" rx="4.5" ry="5.5" fill="#2D3436"/>
      <ellipse cx="79" cy="46" rx="4.5" ry="5.5" fill="#2D3436"/>
      <!-- Eye shine -->
      <circle cx="47" cy="44" r="2" fill="white"/>
      <circle cx="81" cy="44" r="2" fill="white"/>
      <!-- Smile -->
      <path d="M48 60 Q60 72 72 60" stroke="#2D3436" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <!-- Cheeks -->
      <ellipse cx="35" cy="58" rx="6" ry="4" fill="#FFB3B3" opacity="0.4"/>
      <ellipse cx="85" cy="58" rx="6" ry="4" fill="#FFB3B3" opacity="0.4"/>
    </svg>`
};
