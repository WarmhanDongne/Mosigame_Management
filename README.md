# Mosigame Management

Mosigame의 게임·소식·일정·통계 관리용 정적 웹 콘솔입니다.

## 폴더 구조

```text
Mosigame_Management/
├── site/       # GitHub Pages에 배포되는 정적 콘솔
│   ├── html/   # 운영 항목별 실제 HTML 페이지
│   ├── js/     # 공통 콘솔·데이터 어댑터
│   ├── css/    # 공통·이용 현황 스타일
│   ├── assets/ # Firebase·스토어·GitHub 아이콘
│   └── *.html  # 기존 공개 주소를 유지하는 진입 리다이렉트
├── docs/       # 로컬 운영 문서
└── .github/    # Pages 배포 워크플로
```

배포 워크플로는 `site/`만 Pages 아티팩트로 올리며, 루트 HTML은 `html/`의 실제 페이지로
이동합니다. 기존 공개 URL은 리다이렉트로 계속 사용할 수 있습니다.

화면은 왼쪽 메뉴, 가운데 내용, 오른쪽 사용자 화면 미리보기로 나뉩니다. 각 메뉴 함수는 `[가운데, 오른쪽]` HTML을 돌려주고 `views.js`의 `view`가 합칩니다. 좁은 화면에서는 미리보기가 내용 아래로, 휴대폰에서는 메뉴가 화면 아래로 내려갑니다.

운영 화면은 `html/index.html`에서 시작합니다. `html/now-preview.html`은 실제 Firebase 연결이 없는 미리보기입니다. `node --test tests/*.test.mjs`로 저장 데이터 검사를 실행할 수 있습니다.

## 제공 범위

- 지금 상태에서 현재 운영 상태와 저장 전 변경 사항 미리보기
- 게임별 플레이 허용과 상점 진열 설정
- 상점에 진열할 게임 선택과 사용자가 보는 상점 미리보기 (가격·캐릭터는 아직 보기 전용)
- 앱 내 공지와 점검 안내의 다국어 문구 작성
- 시즌 테마 활성화와 해당 연도 적용 기간 설정
- 최근 7일·30일의 게임, 방, 기기, 튜토리얼 통계 조회
- TEST 서버와 모시겜 본 서버를 페이지 안에서 즉시 전환
- 선택한 Firebase에 최근 60일 안에 등록된 휴대폰 전체로 다국어 푸시 알림 발송
- 발송 성공·실패 기기 수와 최근 이력 확인
- Firebase Authentication Google 로그인
- Firebase Custom Claim `operationsAdmin`을 가진 사용자만 저장 가능
- TEST Firebase: **`ban-pick-simulator`**
- 모시겜 본 서버 Firebase: **`project0000-ec01e`**

각 Firebase 앱의 인증·Firestore 구독·Functions 호출은 서로 분리됩니다. 푸시 발송은
`sendOperationsPushNotification` callable이 허용된 두 프로젝트 중 하나인지와
`operationsAdmin` 권한을 다시 검사한 뒤 실행합니다. 본 서버 저장과 발송은 추가 확인을
거치며, 기기 토큰은 화면과 발송 이력에 저장하거나 노출하지 않습니다.

점검 시간은 한국 시간 안내 문구입니다. 점검을 켜고 저장하는 즉시 새 방 생성·참가가 제한되며 종료 시 직접 꺼야 합니다. 여러 영역의 변경은 순차 저장되며 일부 요청이 실패하면 완료된 영역은 그대로 유지됩니다.

## 배포

`main` 브랜치에 푸시하면 GitHub Actions가 GitHub Pages에 자동 배포합니다.
배포 후 GitHub Pages 주소의 도메인을 Firebase Authentication 허용 도메인에
추가해야 Google 로그인이 동작합니다.

두 Firebase 프로젝트 모두 GitHub Pages 도메인을 Authentication 허용 도메인에 등록하고,
사용할 운영자 계정에 `operationsAdmin` custom claim을 부여해야 합니다.
