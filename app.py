from flask import Flask, jsonify, request, send_from_directory
import json
import os
import uuid
from datetime import datetime
from flask_cors import CORS

app = Flask(__name__, static_folder='.')
CORS(app)  # 启用CORS以允许前端访问API

# 数据文件路径
EVENTS_FILE = 'events.json'

# 辅助函数：读取事件数据
def read_events():
    if not os.path.exists(EVENTS_FILE):
        return {"events": []}
    with open(EVENTS_FILE, 'r', encoding='utf-8') as f:
        return json.load(f)

# 辅助函数：写入事件数据
def write_events(data):
    with open(EVENTS_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=4)

# 路由：提供静态文件
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

# API：获取指定月份的所有日程
@app.route('/events', methods=['GET'])
def get_events():
    month = request.args.get('month')  # 格式：YYYY-MM
    data = read_events()
    
    if month:
        # 筛选指定月份的事件
        filtered_events = []
        for event in data['events']:
            if event['date'].startswith(month):
                filtered_events.append(event)
        return jsonify({"events": filtered_events})
    else:
        # 返回所有事件
        return jsonify(data)

# API：创建新的日程
@app.route('/events', methods=['POST'])
def create_event():
    data = read_events()
    new_event = request.json
    
    # 验证必要字段
    if not all(key in new_event for key in ['date', 'text', 'color']):
        return jsonify({"error": "缺少必要字段"}), 400
    
    # 生成唯一ID
    new_event['id'] = str(uuid.uuid4())
    
    # 添加到数据中
    data['events'].append(new_event)
    write_events(data)
    
    return jsonify(new_event), 201

# API：更新日程
@app.route('/events/<event_id>', methods=['PUT'])
def update_event(event_id):
    data = read_events()
    update_data = request.json
    
    # 查找并更新事件
    for event in data['events']:
        if event['id'] == event_id:
            for key in update_data:
                if key in ['date', 'text', 'color']:
                    event[key] = update_data[key]
            write_events(data)
            return jsonify(event)
    
    return jsonify({"error": "事件不存在"}), 404

# API：删除日程
@app.route('/events/<event_id>', methods=['DELETE'])
def delete_event(event_id):
    data = read_events()
    
    # 查找并删除事件
    for i, event in enumerate(data['events']):
        if event['id'] == event_id:
            deleted_event = data['events'].pop(i)
            write_events(data)
            return jsonify(deleted_event)
    
    return jsonify({"error": "事件不存在"}), 404

if __name__ == '__main__':
    app.run(debug=True, port=5000)