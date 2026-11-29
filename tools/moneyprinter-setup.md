# MoneyPrinterTurbo einrichten

MoneyPrinterTurbo liegt als Git-Submodul unter tools/MoneyPrinterTurbo. Die Schritte stammen aus dessen README-en.md. Nach dem Klonen des Haupt-Repos ohne --recurse-submodules zuerst ausführen: git submodule update --init

Voraussetzungen laut README: Python ab 3.11, mindestens 4 CPU-Kerne und 4 GB RAM (empfohlen 8 GB). Eine GPU ist nicht nötig.

## Weg 1: Docker (empfohlen vom Projekt)

1. In den Ordner wechseln: cd tools/MoneyPrinterTurbo
2. config.example.toml nach config.toml kopieren, damit der Container sie einbinden kann: cp config.example.toml config.toml
3. Starten: docker compose -f docker-compose.release.yml up
4. Web-Oberfläche: http://127.0.0.1:8501, API-Dokumentation: http://127.0.0.1:8080/docs

## Weg 2: Manuell mit uv

1. cd tools/MoneyPrinterTurbo
2. uv python install 3.11
3. uv sync --frozen
4. Web-Oberfläche starten: sh webui.sh
5. Optional die API starten: uv run python main.py
6. Optional ohne Browser: uv run python cli.py --video-subject "Thema des Videos"

Ohne uv geht auch: python3.11 -m venv .venv, dann source .venv/bin/activate und pip install -r requirements.txt.

## Keys und config.toml

Beim ersten Start legt das Programm die config.toml aus config.example.toml an. Die Keys (zum Beispiel Pexels, ein LLM-Anbieter) trägst du in der Web-Oberfläche unter den Grundeinstellungen ein. Die config.toml enthält danach Klartext-Keys. Sie ist in der .gitignore des Submoduls und des Haupt-Repos ausgeschlossen und darf nie committed werden. Der Pexels-Key steht zusätzlich als PEXELS_API_KEY in der .env.

Die Datei config.example.toml wird nicht ins Repo-Root kopiert.
