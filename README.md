# Kone Base64 Local

[Install in Tampermonkey](https://raw.githubusercontent.com/3136spec/kone-base64-local/06e35895566ecf4ca0b96ad41b129adc90e13868/kone-base64-local.user.js)

Tampermonkey 설치 후 위 링크를 열고 설치한 뒤 kone.gg 탭을 새로고침하세요. 링크는 검토한 버전의 커밋에 고정되어 있습니다.

- `https://kone.gg/*`의 최상위 페이지에서만 동작합니다.
- 본문의 UTF-8 Base64/Base64URL 덩어리만 (앞뒤 문자는 유지하고) 원문 위치에서 바로 디코딩합니다. 유효한 HTTPS 주소는 직접 클릭할 수 있고, 나머지는 평문으로 표시합니다.
- 스크립트는 외부 전송, 외부 의존성, 브라우저 저장, 링크 자동 열기를 하지 않습니다.
- 일반 AdGuard 필터 구독 링크가 아닙니다. 기존 Kone Base64 확장과 동시에 켜지 마세요.

## Kiosk 공유 도우미 (선택 설치)

[템퍼몽키에 Kiosk 공유 도우미 설치](https://raw.githubusercontent.com/3136spec/kone-base64-local/main/kiosk/kiosk-share-helper.user.js)

Kone용 스크립트와 별개입니다. Kiosk 공유 페이지에서 템퍼몽키 메뉴의 **공유 페이지 공통 비밀번호 설정**을 한 번 선택하면 이후 공유 페이지에서 비밀번호가 자동 입력됩니다. 공통 비밀번호는 자동 제출하지 않으며, **이 링크의 비밀번호 저장 및 열기**로 따로 등록한 링크는 그 비밀번호를 우선 사용합니다. 비밀번호는 템퍼몽키 저장소에만 보관되며 공개 코드에는 포함되지 않습니다. 안내 창의 대기를 건너뛰지 않고, 다운로드를 시작하지 않습니다. 설치 링크는 `main`을 가리키며 템퍼몽키 업데이트 확인에 사용됩니다.
