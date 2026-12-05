# Cutsai

## AWS 운영 배포 설정

- React는 빌드 시 `VITE_API_ORIGIN=https://api.example.com`을 설정한다. API 주소에는 `/api` 경로를 붙이지 않는다. 로컬 개발은 이 값을 비워 Vite 프록시를 사용한다.
- S3에 `front/dist`의 내용물을 배포하고 CloudFront에서 React의 직접 접속 경로(예를 들어 팀 초대 링크)가 `index.html`로 연결되도록 설정한다.
- EC2의 Spring Boot에 `CUTSAI_CORS_ALLOWED_ORIGINS=https://example.com,https://www.example.com`을 설정한다. 실제로 사용하는 HTTPS 프런트 주소만 등록한다.
- API는 프런트와 같은 등록 도메인의 HTTPS 서브도메인을 사용하고 Spring Boot에 `--jwt.cookie-secure=true`를 적용한다.
- Spring Boot를 실행하는 작업 디렉터리 아래에 `back/data`의 사전 JSON을 `data/`로 배치한다.
