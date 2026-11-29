## Mô tả thay đổi
<!-- Tóm tắt ngắn gọn vấn đề, giải pháp và lý do thay đổi -->

## Loại thay đổi
- [ ] `feat`: Tính năng mới
- [ ] `fix`: Sửa lỗi
- [ ] `refactor`: Tái cấu trúc code (không đổi hành vi)
- [ ] `chore` / `ci`: Cấu hình, dependencies, CI/CD
- [ ] `docs`: Tài liệu

## Phạm vi ảnh hưởng & Pipeline kích hoạt
- [ ] Backend (`backend/**` → `Backend Staging` / `Backend Production`)
- [ ] Database / Alembic migration (`schema dubbing`)
- [ ] Frontend (`frontend/**` → `Frontend Staging` / `Frontend Production`)
- [ ] CI/CD (`.github/**`)

## Ghi chú Database / Breaking Changes
<!-- Nếu có thay đổi ORM model hoặc Alembic migration, ghi rõ bước kiểm tra upgrade/downgrade hoặc breaking change nếu có -->
- Không có / N/A

## Checklist kiểm tra trước khi merge

### Backend
- [ ] `cd backend && uv run ruff check .`
- [ ] `cd backend && uv run ruff format --check .`
- [ ] `cd backend && uv run mypy app tests alembic`
- [ ] `cd backend && uv run pytest -v` (hoặc theo layer: `-m unit`, `-m repository`, `-m service`, `-m api`)

### Frontend
- [ ] `cd frontend && bun run format:check`
- [ ] `cd frontend && bun run lint`
- [ ] `cd frontend && bun run typecheck`
- [ ] `cd frontend && bun run test`
- [ ] `cd frontend && bun run build:staging` / `bun run build:production`
