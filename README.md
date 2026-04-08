<img width="672" height="1373" alt="image" src="https://github.com/user-attachments/assets/24750dc2-2f09-41bd-8a81-3d903f899c24" />

# 말해보자

`말해보자`는 프랑스어와 아랍어를 위한 개인용 모바일 웹 학습 앱입니다. iPhone에서는 Safari로 URL만 열면 되고, 단어 등록은 `언어 선택 + 단어 1개 입력`만 하면 됩니다. 뜻, 서로 다른 예문 3개, 예문 해석, 발음 표기, 암기 메모는 Gemini가 자동으로 채웁니다.

## 핵심 방식

- 시작 진단 테스트 없음
- 등록한 단어만 학습 대상
- 단어 하나만 입력하면 Gemini가 관련 정보 자동 생성
- 단어마다 서로 다른 예문 여러 개 저장
- 예문 배열을 돌려 쓰며 빈칸 채우기 문제 자동 생성
- 정답/오답에 따라 복습 주기 자동 조정
- 브라우저 음성 합성으로 단어 발음 듣기 가능
- 브라우저 `localStorage`에 단어와 복습 상태 저장

## 환경 변수

루트에 `.env` 또는 `.env.local` 파일을 만들고 아래 값을 넣으면 됩니다.

```bash
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

배포 스크립트 기준으로는 `.env` 내용을 `api/_server.env`에 함께 복사해 두면
서버 함수가 배포 후에도 같은 키를 읽습니다. 이 파일은 `.gitignore`에 포함되어 있습니다.

## 실행

프런트만 볼 때:

```bash
npm install
npm run dev
```

Gemini 자동 보강 API까지 함께 로컬에서 테스트할 때:

```bash
npm run dev:vercel
```

## 검증

```bash
npm run typecheck
npm run build
```

## 배포

정적 웹앱 + Vercel 서버 함수 조합이라 무료 배포가 가능합니다. 현재 프로젝트는
`process.env`가 있으면 우선 사용하고, 없으면 `api/_server.env`를 읽도록 되어 있어
무인증 프리뷰 배포에서도 Gemini 자동 보강이 동작합니다.
