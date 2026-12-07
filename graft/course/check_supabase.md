# course/check_supabase.py

- ok · function · L36-L37 — def ok(message: str) -> None
- fix · function · L40-L42 — def fix(message: str) -> None
- read_settings · function · L45-L63 — def read_settings() -> dict[str, str]
- missing · function · L66-L73 — def missing(name: str, values: dict[str, str | None]) -> str
- check_database_url · function · L76-L106 — def check_database_url(url: str) -> str | None
- check_project_url · function · L109-L118 — def check_project_url(url: str, ref: str | None) -> bool
- check_key · function · L121-L129 — def check_key(key: str) -> bool
- check_database · function · L132-L146 — def check_database(url: str) -> None
- check_auth · function · L149-L165 — def check_auth(url: str, key: str) -> None
- main · function · L168-L187 — def main() -> int
