# 운영 콘솔 로컬 안내

운영 콘솔의 실제 정적 파일은 `../site/html/`, `../site/js/`, `../site/css/`에 있습니다.

- 시작 페이지: `../site/html/index.html`
- 게임 관리: `../site/html/games.html`
- 공지·점검·알림: `../site/html/notice.html`, `../site/html/maintenance.html`, `../site/html/alert.html`
- 자동 알림·발송 기록: `../site/html/automatic.html`, `../site/html/history.html`

정적 확인이 필요하면 저장소 루트에서 다음처럼 실행합니다.

```bash
python3 -m http.server 8765 --directory site
```

실제 Firebase 조회와 저장은 운영자 로그인 및 `operationsAdmin` 권한이 필요합니다.
