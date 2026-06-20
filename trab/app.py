import json
import os
from flask import Flask, jsonify, request

PRECO_KWH = 0.95
USUARIOS_FILE = "usuarios.json"
REGISTROS_FILE = "registros.json"

app = Flask(__name__, static_folder="frontend", static_url_path="")


def load_json(path, default):
    if not os.path.exists(path):
        return default
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


@app.route("/")
def index():
    return app.send_static_file("index.html")


@app.route("/api/register", methods=["POST"])
def api_register():
    payload = request.get_json() or {}
    username = payload.get("username", "").strip()
    password = payload.get("password", "")
    if not username or not password:
        return jsonify({"error": "Nome de usuário e senha são obrigatórios."}), 400

    usuarios = load_json(USUARIOS_FILE, {})
    if username in usuarios:
        return jsonify({"error": "Nome de usuário já existe."}), 400

    usuarios[username] = password
    save_json(USUARIOS_FILE, usuarios)
    return jsonify({"success": True, "message": "Usuário criado com sucesso."})


@app.route("/api/login", methods=["POST"])
def api_login():
    payload = request.get_json() or {}
    username = payload.get("username", "").strip()
    password = payload.get("password", "")
    usuarios = load_json(USUARIOS_FILE, {})
    if username in usuarios and usuarios[username] == password:
        return jsonify({"success": True, "username": username})
    return jsonify({"error": "Nome de usuário ou senha incorretos."}), 401


@app.route("/api/records", methods=["GET"])
def api_get_records():
    registros = load_json(REGISTROS_FILE, [])
    return jsonify(registros)


@app.route("/api/records", methods=["POST"])
def api_create_record():
    payload = request.get_json() or {}
    registro = {
        "regiao": payload.get("regiao", "").strip(),
        "periodo": payload.get("periodo", "").strip(),
        "energia_consumida": payload.get("energia_consumida", 0),
        "energia_distribuida": payload.get("energia_distribuida", 0),
    }
    if not registro["regiao"] or not registro["periodo"]:
        return jsonify({"error": "Região e período são obrigatórios."}), 400
    if registro["energia_distribuida"] < registro["energia_consumida"]:
        return jsonify({"error": "A energia distribuída não pode ser menor que a energia consumida."}), 400

    registros = load_json(REGISTROS_FILE, [])
    registros.append(registro)
    save_json(REGISTROS_FILE, registros)
    return jsonify({"success": True, "record": registro})


@app.route("/api/records/<int:index>", methods=["PUT"])
def api_update_record(index):
    registros = load_json(REGISTROS_FILE, [])
    if index < 0 or index >= len(registros):
        return jsonify({"error": "Registro não encontrado."}), 404

    payload = request.get_json() or {}
    registro = {
        "regiao": payload.get("regiao", registros[index].get("regiao", "")).strip(),
        "periodo": payload.get("periodo", registros[index].get("periodo", "")).strip(),
        "energia_consumida": payload.get("energia_consumida", registros[index].get("energia_consumida", 0)),
        "energia_distribuida": payload.get("energia_distribuida", registros[index].get("energia_distribuida", 0)),
    }
    if registro["energia_distribuida"] < registro["energia_consumida"]:
        return jsonify({"error": "A energia distribuída não pode ser menor que a energia consumida."}), 400

    registros[index] = registro
    save_json(REGISTROS_FILE, registros)
    return jsonify({"success": True, "record": registro})


@app.route("/api/records/<int:index>", methods=["DELETE"])
def api_delete_record(index):
    registros = load_json(REGISTROS_FILE, [])
    if index < 0 or index >= len(registros):
        return jsonify({"error": "Registro não encontrado."}), 404
    registros.pop(index)
    save_json(REGISTROS_FILE, registros)
    return jsonify({"success": True})


@app.route("/api/loss", methods=["GET"])
def api_loss():
    registros = load_json(REGISTROS_FILE, [])
    total_perdido = 0
    total_valor = 0
    por_registro = []
    for registro in registros:
        energia_perdida = registro["energia_distribuida"] - registro["energia_consumida"]
        custo_perdida = energia_perdida * PRECO_KWH
        total_perdido += energia_perdida
        total_valor += custo_perdida
        por_registro.append({
            "regiao": registro["regiao"],
            "periodo": registro["periodo"],
            "perdido": energia_perdida,
        })
    return jsonify({
        "total_perdido": round(total_perdido, 3),
        "total_valor": round(total_valor, 2),
        "por_registro": por_registro,
    })


@app.after_request
def apply_cors(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE,OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
