# Kone Base64 Local

[Install in Tampermonkey](https://raw.githubusercontent.com/3136spec/kone-base64-local/e761279699137e555d3bee66a6a8ddb249467aa6/kone-base64-local.user.js)

Tampermonkey 설치 후 위 링크를 열고 설치한 뒤 kone.gg 탭을 새로고침하세요. 링크는 검토한 버전의 커밋에 고정되어 있습니다.

- `https://kone.gg/*`의 최상위 페이지에서만 동작합니다.
- 본문에서 줄바꿈으로 구분된 UTF-8 Base64/Base64URL을 원문 위치에서 바로 디코딩합니다. 유효한 HTTPS 주소는 직접 클릭할 수 있고, 나머지는 평문으로 표시합니다.
- 스크립트는 외부 전송, 외부 의존성, 브라우저 저장, 링크 자동 열기를 하지 않습니다.
- 일반 AdGuard 필터 구독 링크가 아닙니다. 기존 Kone Base64 확장과 동시에 켜지 마세요.
