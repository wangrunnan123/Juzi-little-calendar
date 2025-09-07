document.addEventListener('DOMContentLoaded', function() {
    let currentDate = new Date();
    let currentMonth = currentDate.getMonth();
    let currentYear = currentDate.getFullYear();
    let isScrolling = false;
    let lastScrollTime = 0;
    const scrollCooldown = 500; // 滚动冷却时间（毫秒）
    let currentEvents = []; // 存储当前月份的日程数据
    let selectedColor = '#4CAF50'; // 默认选中的颜色
    let editingEventId = null; // 当前正在编辑的日程ID
    
    // 颜色图例数据，存储颜色和对应的任务类型
    let colorLegends = JSON.parse(localStorage.getItem('colorLegends')) || {};
    
    // 已使用的颜色集合
    let usedColors = new Set();

    // 初始化日历
    renderCalendar(currentMonth, currentYear);
    // 加载当前月份的日程数据
    fetchEvents(currentMonth, currentYear);
    
    // 初始化模态框事件监听
    initModalEvents();
    
    // 渲染颜色图例
    renderColorLegends();
    
    // 初始化颜色图例事件监听
    initColorLegendEvents();

    // 添加滚动事件监听器
    document.querySelector('.calendar-container').addEventListener('wheel', function(event) {
        event.preventDefault();
        
        // 检查是否在冷却期内
        const now = new Date().getTime();
        if (now - lastScrollTime < scrollCooldown || isScrolling) return;
        
        lastScrollTime = now;
        isScrolling = true;
        
        // 向下滚动切换到下个月，向上滚动切换到上个月
        if (event.deltaY > 0) {
            // 下个月
            currentMonth++;
            if (currentMonth > 11) {
                currentMonth = 0;
                currentYear++;
            }
        } else {
            // 上个月
            currentMonth--;
            if (currentMonth < 0) {
                currentMonth = 11;
                currentYear--;
            }
        }
        
        // 添加滚动动画效果
        const calendarDays = document.getElementById('calendar-days');
        const direction = event.deltaY > 0 ? 1 : -1;
        
        calendarDays.style.transform = `translateY(${direction * 20}px)`;
        calendarDays.style.opacity = '0.5';
        
        setTimeout(() => {
            renderCalendar(currentMonth, currentYear);
            // 加载新月份的日程数据
            fetchEvents(currentMonth, currentYear);
            calendarDays.style.transform = 'translateY(0)';
            calendarDays.style.opacity = '1';
            
            setTimeout(() => {
                isScrolling = false;
            }, 300);
        }, 200);
    });
    
    // 渲染颜色图例
    function renderColorLegends() {
        const legendContainer = document.getElementById('color-legend-list');
        legendContainer.innerHTML = '';
        
        // 只显示已使用的颜色
        usedColors.forEach(color => {
            // 如果颜色没有对应的描述，使用默认描述
            if (!colorLegends[color]) {
                colorLegends[color] = '未分类任务';
            }
            
            const text = colorLegends[color];
            
            const legendItem = document.createElement('div');
            legendItem.className = 'color-legend-item';
            
            const colorElement = document.createElement('div');
            colorElement.className = 'color-legend-color';
            colorElement.style.backgroundColor = color;
            
            const textElement = document.createElement('div');
            textElement.className = 'color-legend-text';
            textElement.textContent = text;
            
            const editElement = document.createElement('span');
            editElement.className = 'color-legend-edit';
            editElement.textContent = '编辑';
            editElement.setAttribute('data-color', color);
            
            legendItem.appendChild(colorElement);
            legendItem.appendChild(textElement);
            legendItem.appendChild(editElement);
            
            legendContainer.appendChild(legendItem);
        });
        
        // 保存到本地存储
        localStorage.setItem('colorLegends', JSON.stringify(colorLegends));
    }
    
    // 初始化颜色图例事件监听
    function initColorLegendEvents() {
        document.addEventListener('click', function(event) {
            if (event.target.classList.contains('color-legend-edit')) {
                const color = event.target.getAttribute('data-color');
                const currentText = colorLegends[color];
                
                const newText = prompt('请输入此颜色代表的任务类型:', currentText);
                
                if (newText !== null && newText.trim() !== '') {
                    colorLegends[color] = newText.trim();
                    renderColorLegends();
                    // 保存到本地存储
                    localStorage.setItem('colorLegends', JSON.stringify(colorLegends));
                }
            }
        });
    }
    
    // 更新创建事件函数
    const originalCreateEvent = createEvent;
    createEvent = function(eventData) {
        // 直接调用原始的创建事件函数
        // 颜色图例会在renderEventMarkers中自动更新
        originalCreateEvent(eventData);
    };

    // 获取指定月份的日程数据
    function fetchEvents(month, year) {
        const monthStr = `${year}-${String(month + 1).padStart(2, '0')}`;
        fetch(`http://127.0.0.1:5000/events?month=${monthStr}`)
            .then(response => response.json())
            .then(data => {
                currentEvents = data.events;
                renderEventMarkers();
            })
            .catch(error => console.error('获取日程数据失败:', error));
    }

    // 渲染日程文字
    function renderEventMarkers() {
        // 清除所有现有文字标签
        document.querySelectorAll('.event-label').forEach(el => el.remove());
        
        // 清空已使用的颜色集合
        usedColors.clear();
        
        // 为每个日程创建文字标签
        currentEvents.forEach(event => {
            const eventDate = event.date; // 格式: YYYY-MM-DD
            const dateParts = eventDate.split('-');
            const day = parseInt(dateParts[2]);
            const month = parseInt(dateParts[1]) - 1;
            const year = parseInt(dateParts[0]);
            
            // 只处理当前显示月份的日程
            if (month === currentMonth && year === currentYear) {
                // 查找对应的日期元素
                const dayElements = document.querySelectorAll('.day:not(.other-month)');
                if (dayElements.length >= day) {
                    const dayElement = dayElements[day - 1];
                    
                    // 创建文字标签
                    const labelElement = document.createElement('div');
                    labelElement.classList.add('event-label');
                    labelElement.textContent = event.text;
                    labelElement.style.backgroundColor = event.color;
                    labelElement.setAttribute('data-event-id', event.id);
                    
                    // 添加点击事件处理
                    labelElement.addEventListener('click', function(e) {
                        e.stopPropagation();
                        openEventModal(event);
                    });
                    
                    dayElement.appendChild(labelElement);
                    
                    // 添加到已使用的颜色集合
                    usedColors.add(event.color);
                }
            }
        });
        
        // 更新颜色图例
        renderColorLegends();
    }
    
    // 初始化模态框事件监听
    function initModalEvents() {
        const modal = document.getElementById('event-modal');
        const closeButton = document.querySelector('.close-button');
        const form = document.getElementById('event-form');
        const colorOptions = document.querySelectorAll('.color-option');
        const deleteButton = document.getElementById('delete-button');
        
        // 关闭模态框
        closeButton.addEventListener('click', function() {
            modal.style.display = 'none';
        });
        
        // 点击模态框外部关闭
        window.addEventListener('click', function(event) {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        });
        
        // 颜色选择
        colorOptions.forEach(option => {
            option.addEventListener('click', function() {
                // 移除其他选项的选中状态
                colorOptions.forEach(opt => opt.classList.remove('selected'));
                // 添加当前选项的选中状态
                this.classList.add('selected');
                // 更新选中的颜色
                selectedColor = this.getAttribute('data-color');
                document.getElementById('event-color').value = selectedColor;
            });
        });
        
        // 表单提交处理
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const eventId = document.getElementById('event-id').value;
            const eventDate = document.getElementById('event-date').value;
            const eventText = document.getElementById('event-text').value;
            const eventColor = document.getElementById('event-color').value;
            
            if (!eventText) return;
            
            const eventData = {
                date: eventDate,
                text: eventText,
                color: eventColor
            };
            
            if (eventId) {
                // 更新现有日程
                updateEvent(eventId, eventData);
            } else {
                // 创建新日程
                createEvent(eventData);
            }
            
            // 关闭模态框
            modal.style.display = 'none';
        });
        
        // 删除按钮处理
        deleteButton.addEventListener('click', function() {
            if (editingEventId) {
                deleteEvent(editingEventId);
                modal.style.display = 'none';
            }
        });
    }
    
    // 打开事件模态框
    function openEventModal(event = null) {
        const modal = document.getElementById('event-modal');
        const modalTitle = document.getElementById('modal-title');
        const eventIdInput = document.getElementById('event-id');
        const eventDateInput = document.getElementById('event-date');
        const eventTextInput = document.getElementById('event-text');
        const eventColorInput = document.getElementById('event-color');
        const deleteButton = document.getElementById('delete-button');
        const colorOptions = document.querySelectorAll('.color-option');
        
        // 重置表单
        document.getElementById('event-form').reset();
        
        // 移除所有颜色选项的选中状态
        colorOptions.forEach(opt => opt.classList.remove('selected'));
        
        if (event) {
            // 编辑模式
            modalTitle.textContent = '编辑日程';
            eventIdInput.value = event.id;
            eventDateInput.value = event.date;
            eventTextInput.value = event.text;
            eventColorInput.value = event.color;
            deleteButton.style.display = 'block';
            editingEventId = event.id;
            
            // 选中对应的颜色
            const colorOption = document.querySelector(`.color-option[data-color="${event.color}"]`);
            if (colorOption) {
                colorOption.classList.add('selected');
                selectedColor = event.color;
            }
        } else {
            // 添加模式
            modalTitle.textContent = '添加日程';
            eventIdInput.value = '';
            // 保留eventDateInput.value，不要清空它，因为它在点击日期时已经被设置
            eventTextInput.value = '';
            eventColorInput.value = selectedColor;
            deleteButton.style.display = 'none';
            editingEventId = null;
            
            // 选中默认颜色
            const defaultColorOption = document.querySelector(`.color-option[data-color="${selectedColor}"]`);
            if (defaultColorOption) {
                defaultColorOption.classList.add('selected');
            }
        }
        
        // 显示模态框
        modal.style.display = 'block';
    }
    
    // 创建新日程
    function createEvent(eventData) {
        fetch('http://127.0.0.1:5000/events', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(eventData)
        })
        .then(response => response.json())
        .then(data => {
            // 重新获取日程数据
            fetchEvents(currentMonth, currentYear);
        })
        .catch(error => console.error('创建日程失败:', error));
    }
    
    // 更新日程
    function updateEvent(eventId, eventData) {
        fetch(`http://127.0.0.1:5000/events/${eventId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(eventData)
        })
        .then(response => response.json())
        .then(data => {
            // 重新获取日程数据
            fetchEvents(currentMonth, currentYear);
        })
        .catch(error => console.error('更新日程失败:', error));
    }
    
    // 删除日程
    function deleteEvent(eventId) {
        fetch(`http://127.0.0.1:5000/events/${eventId}`, {
            method: 'DELETE'
        })
        .then(response => response.json())
        .then(data => {
            // 重新获取日程数据
            fetchEvents(currentMonth, currentYear);
        })
        .catch(error => console.error('删除日程失败:', error));
    }

    // 渲染日历函数
    function renderCalendar(month, year) {
        // 更新标题
        const monthNames = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
        document.getElementById('month-year').textContent = `${year}年${monthNames[month]}`;

        // 获取当月第一天
        const firstDay = new Date(year, month, 1);
        // 获取当月最后一天
        const lastDay = new Date(year, month + 1, 0);
        
        // 获取当月第一天是星期几（0-6，0表示星期日）
        const firstDayIndex = firstDay.getDay();
        // 获取当月天数
        const daysInMonth = lastDay.getDate();
        
        // 获取上个月最后一天
        const prevLastDay = new Date(year, month, 0);
        const prevDaysInMonth = prevLastDay.getDate();

        // 清空日历
        const calendarDays = document.getElementById('calendar-days');
        calendarDays.innerHTML = '';

        // 添加上个月的日期
        for (let i = firstDayIndex; i > 0; i--) {
            const dayElement = document.createElement('div');
            dayElement.classList.add('day', 'other-month');
            dayElement.innerHTML = `<div class="day-number">${prevDaysInMonth - i + 1}</div>`;
            calendarDays.appendChild(dayElement);
        }

        // 获取今天的日期
        const today = new Date();
        const todayDate = today.getDate();
        const todayMonth = today.getMonth();
        const todayYear = today.getFullYear();

        // 添加当月的日期
        for (let i = 1; i <= daysInMonth; i++) {
            const dayElement = document.createElement('div');
            dayElement.classList.add('day');
            
            // 检查是否是今天
            if (i === todayDate && month === todayMonth && year === todayYear) {
                dayElement.classList.add('current-day');
            }
            
            // 检查是否是过去的日期
            const dayDate = new Date(year, month, i);
            if (dayDate < today && !(i === todayDate && month === todayMonth && year === todayYear)) {
                dayElement.classList.add('past-day');
            }
            
            dayElement.innerHTML = `<div class="day-number">${i}</div>`;
            
            // 添加点击事件，用于添加新日程
            dayElement.addEventListener('click', function() {
                const clickedDate = new Date(year, month, i);
                const formattedDate = `${clickedDate.getFullYear()}-${String(clickedDate.getMonth() + 1).padStart(2, '0')}-${String(clickedDate.getDate()).padStart(2, '0')}`;
                
                // 设置日期并打开模态框
                document.getElementById('event-date').value = formattedDate;
                openEventModal();
            });
            
            calendarDays.appendChild(dayElement);
        }

        // 计算需要添加的下个月日期数量
        const nextDays = 42 - (firstDayIndex + daysInMonth);
        
        // 添加下个月的日期
        for (let i = 1; i <= nextDays; i++) {
            const dayElement = document.createElement('div');
            dayElement.classList.add('day', 'other-month');
            dayElement.innerHTML = `<div class="day-number">${i}</div>`;
            calendarDays.appendChild(dayElement);
        }
    }
});