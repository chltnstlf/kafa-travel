/* 여기만 고치면 됩니다. 비워 두면 '체험판'으로 열립니다(글이 그 기기에만 저장). */
window.TRAVEL_CONFIG = {
  name: '비행운',

  /* Cloudflare에 올린 서버 주소. https://….workers.dev
     채우면 아래 Supabase 대신 이쪽을 씁니다. */
  cloudUrl: 'https://kafa-travel.cf-local.workers.dev',

  /* Supabase > Settings > API Keys 에서 복사.
     키는 반드시 sb_publishable_ 로 시작하는 것만. secret 키는 절대 넣지 마세요. */
  supabaseUrl: '',
  supabaseKey: '',

  /* 이 안에서 찍힌 사진이나 고른 위치는 올라가지 않습니다. */
  blockedAreas: [
    { name: '공군사관학교', lat: 36.5817, lng: 127.5251, km: 1.6 },
  ],
};
