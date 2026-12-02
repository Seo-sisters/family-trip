/* 앱 설정. Google Cloud에서 만든 OAuth 클라이언트 ID를 아래 따옴표 안에 넣으면 구글 드라이브에 저장합니다.
   비워 두면 이 기기 브라우저에 저장합니다. (클라이언트 ID는 비밀번호가 아니라 공개돼도 괜찮아요.) */
window.APP_CONFIG = {
  googleClientId: '495499164519-hq991h4sdh8pt6p31ljqe0p0bleammsd.apps.googleusercontent.com',
   googleApiKey: 'AIzaSyCn7DJow58HRHEh9xB1VO03EFES-TZT3Q8',
  version: '1.4.0',
  /* 여행 사진 최대 장수: 여행 일수가 shortDays 이하면 하루 shortPerDay장, 넘으면 하루 perDay장
     지금: 당일 5장, 1박 2일 6장, 2박 3일 9장 */
  photoRule: { shortDays: 1, shortPerDay: 5, perDay: 3 }
};
