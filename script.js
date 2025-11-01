// Firebase 설정 (사용자가 직접 설정)
const firebaseConfig = {
    // 여기에 Firebase 설정을 입력하세요
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
};

// Firebase 초기화
let db;
if (firebaseConfig.apiKey) {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
}

// 이벤트 데이터를 관리하는 클래스
class EventManager {
    constructor() {
        this.events = [];
        this.dDays = [];
        this.storageKey = 'ysmCalendarEvents';
        this.dDayStorageKey = 'ysmCalendarDDays';
        this.currentTab = 'form';
        this.currentDate = new Date();
        this.specialDays = this.initializeSpecialDays();
        this.init();
    }

    // 초기화
    init() {
        this.loadEvents();
        this.loadDDays();
        this.renderEvents();
        this.renderCalendar();
        this.renderDDays();
        this.setupEventListeners();
        this.setupMobileNavigation();
        this.setupCalendarNavigation();
    }

    // LocalStorage에서 이벤트 불러오기
    loadEvents() {
        const storedEvents = localStorage.getItem(this.storageKey);
        if (storedEvents) {
            this.events = JSON.parse(storedEvents);
        }
    }

    // LocalStorage에서 D-Day 불러오기
    loadDDays() {
        const storedDDays = localStorage.getItem(this.dDayStorageKey);
        if (storedDDays) {
            this.dDays = JSON.parse(storedDDays);
        }
    }

    // LocalStorage에 이벤트 저장하기
    saveEvents() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.events));
    }

    // LocalStorage에 D-Day 저장하기
    saveDDays() {
        localStorage.setItem(this.dDayStorageKey, JSON.stringify(this.dDays));
    }

    // 새 이벤트 추가
    addEvent(eventData) {
        const newEvent = {
            id: this.generateEventId(), // 고유 ID 생성
            name: eventData.eventName.trim(),
            date: eventData.eventDate,
            description: eventData.eventDescription.trim(),
            createdAt: new Date().toISOString(),
            shareUrl: this.generateShareUrl()
        };

        this.events.push(newEvent);
        this.sortEventsByDate();
        this.saveEvents();
        this.saveEventToFirestore(newEvent);
        this.renderEvents();
        this.renderCalendar();
    }

    // 고유 이벤트 ID 생성
    generateEventId() {
        return 'event_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 9);
    }

    // 공유 URL 생성
    generateShareUrl() {
        const baseUrl = window.location.origin;
        return `${baseUrl}/event.html`;
    }

    // Firestore에 이벤트 저장
    async saveEventToFirestore(event) {
        if (!db) {
            console.log('Firebase가 설정되지 않았습니다.');
            return;
        }

        try {
            await db.collection('events').doc(event.id).set({
                name: event.name,
                date: event.date,
                description: event.description,
                createdAt: event.createdAt,
                shareUrl: event.shareUrl
            });
            console.log('이벤트가 Firestore에 저장되었습니다.');
        } catch (error) {
            console.error('Firestore 저장 오류:', error);
        }
    }

    // 새 D-Day 추가
    addDDay(dDayData) {
        const newDDay = {
            id: Date.now().toString(),
            title: dDayData.title.trim(),
            targetDate: dDayData.targetDate,
            description: dDayData.description.trim()
        };

        this.dDays.push(newDDay);
        this.saveDDays();
        this.renderDDays();
    }

    // D-Day 삭제
    deleteDDay(dDayId) {
        this.dDays = this.dDays.filter(dDay => dDay.id !== dDayId);
        this.saveDDays();
        this.renderDDays();
    }

    // 이벤트 삭제
    deleteEvent(eventId) {
        this.events = this.events.filter(event => event.id !== eventId);
        this.saveEvents();
        this.deleteEventFromFirestore(eventId);
        this.renderEvents();
        this.renderCalendar();
    }

    // Firestore에서 이벤트 삭제
    async deleteEventFromFirestore(eventId) {
        if (!db) {
            console.log('Firebase가 설정되지 않았습니다.');
            return;
        }

        try {
            await db.collection('events').doc(eventId).delete();
            console.log('이벤트가 Firestore에서 삭제되었습니다.');
        } catch (error) {
            console.error('Firestore 삭제 오류:', error);
        }
    }

    // 날짜순으로 정렬 (오름차순)
    sortEventsByDate() {
        this.events.sort((a, b) => new Date(a.date) - new Date(b.date));
    }

    // 이벤트 목록 렌더링
    renderEvents() {
        const container = document.getElementById('eventsContainer');
        const noEvents = document.getElementById('noEvents');
        const eventCount = document.getElementById('eventCount');

        // 이벤트 개수 업데이트
        eventCount.textContent = `${this.events.length}개`;

        if (this.events.length === 0) {
            noEvents.style.display = 'flex';
            return;
        }

        noEvents.style.display = 'none';

        const eventsHTML = this.events.map(event => this.createEventCard(event)).join('');
        container.innerHTML = eventsHTML;

        // 삭제 버튼 이벤트 리스너 추가
        this.addDeleteEventListeners();
        // 공유 버튼 이벤트 리스너 추가
        this.addShareEventListeners();
    }

    // 이벤트 카드 HTML 생성
    createEventCard(event) {
        const formattedDate = this.formatDate(event.date);
        
        return `
            <div class="event-card" data-event-id="${event.id}">
                <div class="event-card-header">
                    <h3 class="event-name">${this.escapeHtml(event.name)}</h3>
                    <span class="event-date">${formattedDate}</span>
                </div>
                <p class="event-description">${this.escapeHtml(event.description)}</p>
                <div class="event-actions">
                    <button class="share-btn" data-event-id="${event.id}">🔗 링크 복사</button>
                    <button class="social-share-btn" data-event-id="${event.id}">📤 공유</button>
                    <button class="delete-btn" data-event-id="${event.id}">삭제</button>
                </div>
            </div>
        `;
    }

    // 날짜 포맷팅
    formatDate(dateString) {
        const date = new Date(dateString);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        
        return `${year}.${month}.${day}`;
    }

    // HTML 이스케이프 (XSS 방지)
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 삭제 버튼 이벤트 리스너 추가
    addDeleteEventListeners() {
        const deleteButtons = document.querySelectorAll('.delete-btn');
        deleteButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const eventId = e.target.getAttribute('data-event-id');
                if (confirm('정말로 이 이벤트를 삭제하시겠습니까?')) {
                    this.deleteEvent(eventId);
                }
            });
        });
    }

    // 공유 버튼 이벤트 리스너 추가
    addShareEventListeners() {
        const shareButtons = document.querySelectorAll('.share-btn');
        const socialShareButtons = document.querySelectorAll('.social-share-btn');
        
        shareButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const eventId = e.target.getAttribute('data-event-id');
                this.copyEventLink(eventId);
            });
        });

        socialShareButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const eventId = e.target.getAttribute('data-event-id');
                this.showSocialShareOptions(eventId);
            });
        });
    }

    // 이벤트 링크 복사
    async copyEventLink(eventId) {
        const event = this.events.find(e => e.id === eventId);
        if (!event) return;

        const shareUrl = `${event.shareUrl}?id=${eventId}`;
        
        try {
            await navigator.clipboard.writeText(shareUrl);
            this.showToastMessage('링크가 복사되었습니다!');
        } catch (error) {
            // 클립보드 API가 지원되지 않는 경우 대체 방법
            this.fallbackCopyToClipboard(shareUrl);
        }
    }

    // 클립보드 복사 대체 방법
    fallbackCopyToClipboard(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            this.showToastMessage('링크가 복사되었습니다!');
        } catch (error) {
            this.showToastMessage('복사에 실패했습니다.');
        }
        document.body.removeChild(textArea);
    }

    // 소셜 공유 옵션 표시
    showSocialShareOptions(eventId) {
        const event = this.events.find(e => e.id === eventId);
        if (!event) return;

        const shareUrl = `${event.shareUrl}?id=${eventId}`;
        const shareText = `${event.name} - YSM 캘린더 이벤트`;
        
        // 소셜 공유 모달 생성
        const modal = document.createElement('div');
        modal.className = 'social-share-modal';
        modal.innerHTML = `
            <div class="social-share-content">
                <h3>이벤트 공유하기</h3>
                <p>${event.name}</p>
                <div class="social-buttons">
                    <button class="social-btn twitter" data-platform="twitter">
                        🐦 Twitter
                    </button>
                    <button class="social-btn facebook" data-platform="facebook">
                        📘 Facebook
                    </button>
                    <button class="social-btn kakao" data-platform="kakao">
                        💬 카카오톡
                    </button>
                    <button class="social-btn link" data-platform="link">
                        🔗 링크 복사
                    </button>
                </div>
                <button class="close-modal">닫기</button>
            </div>
        `;

        document.body.appendChild(modal);

        // 소셜 공유 버튼 이벤트
        modal.querySelectorAll('.social-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const platform = e.target.getAttribute('data-platform');
                this.shareToSocial(platform, shareUrl, shareText);
            });
        });

        // 모달 닫기
        modal.querySelector('.close-modal').addEventListener('click', () => {
            document.body.removeChild(modal);
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });
    }

    // 소셜 미디어 공유
    shareToSocial(platform, url, text) {
        let shareUrl = '';
        
        switch (platform) {
            case 'twitter':
                shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
                break;
            case 'facebook':
                shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
                break;
            case 'kakao':
                // 카카오톡 공유는 Kakao SDK가 필요하므로 링크 복사로 대체
                this.copyEventLink(this.events.find(e => url.includes(e.id)).id);
                return;
            case 'link':
                this.copyEventLink(this.events.find(e => url.includes(e.id)).id);
                return;
        }
        
        if (shareUrl) {
            window.open(shareUrl, '_blank', 'width=600,height=400');
        }
    }

    // 토스트 메시지 표시
    showToastMessage(message) {
        const toast = document.createElement('div');
        toast.className = 'toast-message';
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: #48bb78;
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 1000;
            animation: slideInDown 0.3s ease;
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideOutUp 0.3s ease';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 2000);
    }

    // 폼 이벤트 리스너 설정
    setupEventListeners() {
        const form = document.getElementById('eventForm');
        
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const formData = new FormData(form);
            const eventData = {
                eventName: formData.get('eventName'),
                eventDate: formData.get('eventDate'),
                eventDescription: formData.get('eventDescription')
            };

            // 유효성 검사
            if (!this.validateEventData(eventData)) {
                return;
            }

            this.addEvent(eventData);
            form.reset();
            
            // 성공 메시지 표시
            this.showSuccessMessage('이벤트가 성공적으로 등록되었습니다!');
            
            // 모바일에서 목록 탭으로 자동 전환
            if (window.innerWidth <= 768) {
                this.switchTab('list');
            }
        });

        // 오늘 날짜를 기본값으로 설정
        this.setTodayAsDefault();
        
        // D-Day 폼 이벤트 리스너 설정
        this.setupDDayFormListeners();
    }

    // 모바일 네비게이션 설정
    setupMobileNavigation() {
        const navButtons = document.querySelectorAll('.nav-btn');
        
        navButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const tab = e.target.getAttribute('data-tab');
                this.switchTab(tab);
            });
        });
    }

    // 탭 전환
    switchTab(tab) {
        // 모든 탭 버튼 비활성화
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // 모든 섹션 숨기기
        document.querySelectorAll('.mobile-section').forEach(section => {
            section.classList.remove('active');
        });
        
        // 선택된 탭 활성화
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
        document.getElementById(`${tab}Section`).classList.add('active');
        
        this.currentTab = tab;
        
        // 목록 탭으로 전환 시 이벤트 목록과 달력 새로고침
        if (tab === 'list') {
            this.renderEvents();
            this.renderCalendar();
        }
        
        // D-Day 탭으로 전환 시 D-Day 목록 새로고침
        if (tab === 'dday') {
            this.renderDDays();
        }
    }

    // 이벤트 데이터 유효성 검사
    validateEventData(data) {
        if (!data.eventName.trim()) {
            alert('이벤트명을 입력해주세요.');
            return false;
        }

        if (!data.eventDate) {
            alert('날짜를 선택해주세요.');
            return false;
        }

        // 과거 날짜 체크
        const selectedDate = new Date(data.eventDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (selectedDate < today) {
            if (!confirm('선택한 날짜가 과거입니다. 그래도 등록하시겠습니까?')) {
                return false;
            }
        }

        return true;
    }

    // 오늘 날짜를 기본값으로 설정
    setTodayAsDefault() {
        const today = new Date();
        const dateInput = document.getElementById('eventDate');
        const todayString = today.toISOString().split('T')[0];
        dateInput.value = todayString;
    }

    // 성공 메시지 표시
    showSuccessMessage(message) {
        // 기존 메시지 제거
        const existingMessage = document.querySelector('.success-message');
        if (existingMessage) {
            existingMessage.remove();
        }

        // 새 메시지 생성
        const messageDiv = document.createElement('div');
        messageDiv.className = 'success-message';
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: #48bb78;
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 1000;
            animation: slideInDown 0.3s ease;
            max-width: 90%;
            text-align: center;
            font-size: 14px;
        `;
        messageDiv.textContent = message;

        document.body.appendChild(messageDiv);

        // 3초 후 자동 제거
        setTimeout(() => {
            messageDiv.style.animation = 'slideOutUp 0.3s ease';
            setTimeout(() => {
                if (messageDiv.parentNode) {
                    messageDiv.parentNode.removeChild(messageDiv);
                }
            }, 300);
        }, 3000);
    }

    // D-Day 폼 이벤트 리스너 설정
    setupDDayFormListeners() {
        const dDayForm = document.getElementById('dDayForm');
        
        if (dDayForm) {
            dDayForm.addEventListener('submit', (e) => {
                e.preventDefault();
                
                const formData = new FormData(dDayForm);
                const dDayData = {
                    title: formData.get('dDayTitle'),
                    targetDate: formData.get('dDayTargetDate'),
                    description: formData.get('dDayDescription')
                };

                // 유효성 검사
                if (!this.validateDDayData(dDayData)) {
                    return;
                }

                this.addDDay(dDayData);
                dDayForm.reset();
                
                // 성공 메시지 표시
                this.showSuccessMessage('D-Day가 성공적으로 등록되었습니다!');
                
                // 모바일에서 D-Day 탭으로 자동 전환
                if (window.innerWidth <= 768) {
                    this.switchTab('dday');
                }
            });
        }
    }

    // D-Day 데이터 유효성 검사
    validateDDayData(data) {
        if (!data.title.trim()) {
            alert('D-Day 제목을 입력해주세요.');
            return false;
        }

        if (!data.targetDate) {
            alert('목표 날짜를 선택해주세요.');
            return false;
        }

        // 과거 날짜 체크
        const selectedDate = new Date(data.targetDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (selectedDate < today) {
            if (!confirm('선택한 날짜가 과거입니다. 그래도 등록하시겠습니까?')) {
                return false;
            }
        }

        return true;
    }

    // 달력 렌더링
    renderCalendar() {
        const calendarGrid = document.getElementById('calendarGrid');
        const currentMonthElement = document.getElementById('currentMonth');
        
        if (!calendarGrid || !currentMonthElement) return;

        const year = this.currentDate.getFullYear();
        const month = this.currentDate.getMonth();
        
        // 현재 월 표시
        currentMonthElement.textContent = `${year}년 ${month + 1}월`;
        
        // 달력 그리드 초기화
        calendarGrid.innerHTML = '';
        
        // 요일 헤더
        const dayHeaders = ['일', '월', '화', '수', '목', '금', '토'];
        dayHeaders.forEach(day => {
            const dayHeader = document.createElement('div');
            dayHeader.className = 'calendar-day-header';
            dayHeader.textContent = day;
            calendarGrid.appendChild(dayHeader);
        });
        
        // 달력 날짜 생성
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startDate = new Date(firstDay);
        startDate.setDate(startDate.getDate() - firstDay.getDay());
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // 6주 * 7일 = 42일 표시
        for (let i = 0; i < 42; i++) {
            const currentDay = new Date(startDate);
            currentDay.setDate(startDate.getDate() + i);
            
            const dayElement = this.createCalendarDay(currentDay, month, today);
            calendarGrid.appendChild(dayElement);
        }
    }

    // 달력 날짜 요소 생성
    createCalendarDay(date, currentMonth, today) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';
        
        const dayNumber = date.getDate();
        const isCurrentMonth = date.getMonth() === currentMonth;
        const isToday = date.getTime() === today.getTime();
        
        // 이벤트가 있는 날짜 찾기
        const dayEvents = this.getEventsForDate(date);
        const specialDay = this.getSpecialDayForDate(date);
        
        if (!isCurrentMonth) {
            dayElement.classList.add('other-month');
        }
        
        if (isToday) {
            dayElement.classList.add('today');
        }
        
        if (dayEvents.length > 0) {
            dayElement.classList.add('has-event');
        }
        
        if (specialDay) {
            dayElement.classList.add('has-special-day');
            dayElement.classList.add(`special-${specialDay.type}`);
        }
        
        // 날짜 번호
        const dayNumberElement = document.createElement('div');
        dayNumberElement.className = 'calendar-day-number';
        dayNumberElement.textContent = dayNumber;
        dayElement.appendChild(dayNumberElement);
        
        // 특별한 날 표시
        if (specialDay) {
            const specialDayElement = document.createElement('div');
            specialDayElement.className = 'calendar-special-day';
            specialDayElement.innerHTML = `${specialDay.icon} ${specialDay.name}`;
            dayElement.appendChild(specialDayElement);
        }
        
        // 이벤트 표시
        if (dayEvents.length > 0) {
            const eventsContainer = document.createElement('div');
            eventsContainer.className = 'calendar-day-events';
            
            // 최대 3개 이벤트만 표시
            const eventsToShow = dayEvents.slice(0, 3);
            eventsToShow.forEach(event => {
                const eventDot = document.createElement('div');
                eventDot.className = 'calendar-event-dot';
                eventsContainer.appendChild(eventDot);
            });
            
            dayElement.appendChild(eventsContainer);
        }
        
        // 툴팁 생성 (특별한 날 + 이벤트)
        const tooltip = document.createElement('div');
        tooltip.className = 'calendar-event-tooltip';
        let tooltipText = '';
        
        if (specialDay) {
            tooltipText += `${specialDay.icon} ${specialDay.name}`;
            if (dayEvents.length > 0) {
                tooltipText += '\n' + dayEvents.map(event => `• ${event.name}`).join('\n');
            }
        } else if (dayEvents.length > 0) {
            tooltipText = dayEvents.map(event => event.name).join(', ');
        }
        
        if (tooltipText) {
            tooltip.textContent = tooltipText;
            dayElement.appendChild(tooltip);
        }
        
        // 날짜 클릭 이벤트
        dayElement.addEventListener('click', () => {
            this.showDayDetails(date, dayEvents, specialDay);
        });
        
        return dayElement;
    }

    // 특별한 날 데이터 초기화
    initializeSpecialDays() {
        const currentYear = new Date().getFullYear();
        const specialDays = {};
        
        // 고정 공휴일 및 특별한 날
        const fixedDays = [
            { month: 1, day: 1, name: '신정', type: 'holiday', icon: '🎊' },
            { month: 2, day: 14, name: '발렌타인데이', type: 'special', icon: '💕' },
            { month: 3, day: 1, name: '삼일절', type: 'holiday', icon: '🇰🇷' },
            { month: 3, day: 14, name: '화이트데이', type: 'special', icon: '🤍' },
            { month: 4, day: 14, name: '블랙데이', type: 'special', icon: '🖤' },
            { month: 5, day: 5, name: '어린이날', type: 'holiday', icon: '👶' },
            { month: 5, day: 8, name: '어버이날', type: 'special', icon: '👨‍👩‍👧‍👦' },
            { month: 5, day: 15, name: '스승의날', type: 'special', icon: '👨‍🏫' },
            { month: 6, day: 6, name: '현충일', type: 'holiday', icon: '🕊️' },
            { month: 8, day: 15, name: '광복절', type: 'holiday', icon: '🇰🇷' },
            { month: 9, day: 14, name: '포토데이', type: 'special', icon: '📸' },
            { month: 10, day: 3, name: '개천절', type: 'holiday', icon: '🇰🇷' },
            { month: 10, day: 9, name: '한글날', type: 'holiday', icon: '📝' },
            { month: 11, day: 11, name: '빼빼로데이', type: 'special', icon: '🍫' },
            { month: 12, day: 14, name: '무지개데이', type: 'special', icon: '🌈' },
            { month: 12, day: 25, name: '크리스마스', type: 'holiday', icon: '🎄' },
            { month: 12, day: 31, name: '신정전야', type: 'special', icon: '🎆' }
        ];
        
        // 음력 공휴일 (2024년 기준)
        const lunarHolidays = [
            { month: 2, day: 9, name: '설날', type: 'holiday', icon: '🧧', isLunar: true },
            { month: 2, day: 10, name: '설날', type: 'holiday', icon: '🧧', isLunar: true },
            { month: 2, day: 11, name: '설날', type: 'holiday', icon: '🧧', isLunar: true },
            { month: 4, day: 10, name: '부처님오신날', type: 'holiday', icon: '🕉️', isLunar: true },
            { month: 8, day: 14, name: '추석', type: 'holiday', icon: '🌕', isLunar: true },
            { month: 8, day: 15, name: '추석', type: 'holiday', icon: '🌕', isLunar: true },
            { month: 8, day: 16, name: '추석', type: 'holiday', icon: '🌕', isLunar: true }
        ];
        
        // 모든 특별한 날을 날짜 키로 저장
        [...fixedDays, ...lunarHolidays].forEach(day => {
            const dateKey = `${currentYear}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`;
            specialDays[dateKey] = day;
        });
        
        return specialDays;
    }

    // 특정 날짜의 이벤트 가져오기
    getEventsForDate(date) {
        const dateString = date.toISOString().split('T')[0];
        return this.events.filter(event => event.date === dateString);
    }

    // 특정 날짜의 특별한 날 가져오기
    getSpecialDayForDate(date) {
        const dateString = date.toISOString().split('T')[0];
        return this.specialDays[dateString] || null;
    }

    // D-Day 계산
    calculateDDay(targetDate) {
        const today = new Date();
        const target = new Date(targetDate);
        
        // 시간을 00:00:00으로 설정
        today.setHours(0, 0, 0, 0);
        target.setHours(0, 0, 0, 0);
        
        const diffTime = target.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        return diffDays;
    }

    // D-Day 포맷팅
    formatDDay(days) {
        if (days === 0) {
            return 'D-Day';
        } else if (days > 0) {
            return `D-${days}`;
        } else {
            return `D+${Math.abs(days)}`;
        }
    }

    // 날짜별 상세 정보 표시
    showDayDetails(date, events, specialDay) {
        const formattedDate = this.formatDate(date.toISOString().split('T')[0]);
        let message = `${formattedDate}\n\n`;
        
        if (specialDay) {
            message += `🎉 특별한 날: ${specialDay.icon} ${specialDay.name}\n`;
            if (specialDay.type === 'holiday') {
                message += `(공휴일)\n`;
            } else {
                message += `(특별한 날)\n`;
            }
            message += '\n';
        }
        
        if (events.length > 0) {
            message += `📅 등록된 이벤트:\n`;
            events.forEach(event => {
                message += `• ${event.name}\n`;
                if (event.description) {
                    message += `  ${event.description}\n`;
                }
            });
        } else if (!specialDay) {
            message += '등록된 이벤트가 없습니다.';
        }
        
        alert(message);
    }

    // 달력 네비게이션 설정
    setupCalendarNavigation() {
        const prevButton = document.getElementById('prevMonth');
        const nextButton = document.getElementById('nextMonth');
        
        if (prevButton) {
            prevButton.addEventListener('click', () => {
                this.currentDate.setMonth(this.currentDate.getMonth() - 1);
                this.renderCalendar();
            });
        }
        
        if (nextButton) {
            nextButton.addEventListener('click', () => {
                this.currentDate.setMonth(this.currentDate.getMonth() + 1);
                this.renderCalendar();
            });
        }
    }

    // D-Day 렌더링
    renderDDays() {
        const dDayContainer = document.getElementById('dDayContainer');
        const dDayCount = document.getElementById('dDayCount');
        
        if (!dDayContainer) return;

        // D-Day 개수 업데이트
        if (dDayCount) {
            dDayCount.textContent = `${this.dDays.length}개`;
        }

        if (this.dDays.length === 0) {
            dDayContainer.innerHTML = `
                <div class="no-ddays">
                    <div class="no-ddays-icon">⏰</div>
                    <p>등록된 D-Day가 없습니다.</p>
                    <p>새 D-Day를 등록해보세요!</p>
                </div>
            `;
            return;
        }

        const dDayHTML = this.dDays.map(dDay => {
            const daysLeft = this.calculateDDay(dDay.targetDate);
            const formattedDDay = this.formatDDay(daysLeft);
            const targetDateFormatted = this.formatDate(dDay.targetDate);
            
            let urgencyClass = '';
            if (daysLeft <= 0) {
                urgencyClass = 'dday-past';
            } else if (daysLeft <= 3) {
                urgencyClass = 'dday-urgent';
            } else if (daysLeft <= 7) {
                urgencyClass = 'dday-close';
            }

            return `
                <div class="dday-card ${urgencyClass}" data-dday-id="${dDay.id}">
                    <div class="dday-header">
                        <h4 class="dday-title">${this.escapeHtml(dDay.title)}</h4>
                        <span class="dday-count">${formattedDDay}</span>
                    </div>
                    <div class="dday-details">
                        <p class="dday-date">📅 ${targetDateFormatted}</p>
                        ${dDay.description ? `<p class="dday-description">${this.escapeHtml(dDay.description)}</p>` : ''}
                    </div>
                    <div class="dday-actions">
                        <button class="delete-dday-btn" data-dday-id="${dDay.id}">삭제</button>
                    </div>
                </div>
            `;
        }).join('');

        dDayContainer.innerHTML = dDayHTML;

        // 삭제 버튼 이벤트 리스너 추가
        this.addDDayDeleteEventListeners();
    }

    // D-Day 삭제 버튼 이벤트 리스너 추가
    addDDayDeleteEventListeners() {
        const deleteButtons = document.querySelectorAll('.delete-dday-btn');
        deleteButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const dDayId = e.target.getAttribute('data-dday-id');
                if (confirm('정말로 이 D-Day를 삭제하시겠습니까?')) {
                    this.deleteDDay(dDayId);
                }
            });
        });
    }
}

// CSS 애니메이션 추가
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInDown {
        from {
            transform: translate(-50%, -100%);
            opacity: 0;
        }
        to {
            transform: translate(-50%, 0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutUp {
        from {
            transform: translate(-50%, 0);
            opacity: 1;
        }
        to {
            transform: translate(-50%, -100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// 페이지 로드 시 EventManager 초기화
document.addEventListener('DOMContentLoaded', () => {
    window.eventManager = new EventManager();
});

// 모바일 성능 최적화
document.addEventListener('DOMContentLoaded', () => {
    // 터치 이벤트 최적화
    document.addEventListener('touchstart', function() {}, {passive: true});
    document.addEventListener('touchmove', function() {}, {passive: true});
    
    // 스크롤 성능 최적화
    document.addEventListener('scroll', function() {}, {passive: true});
    
    // 모바일 줌 방지 (선택적)
    document.addEventListener('gesturestart', function (e) {
        e.preventDefault();
    });
});

// 페이지 언로드 시 데이터 저장 (추가 안전장치)
window.addEventListener('beforeunload', () => {
    // 이미 자동으로 저장되지만 추가 안전장치
    console.log('페이지를 떠나기 전 데이터 저장 완료');
});

// 모바일에서 뒤로가기 버튼 처리
window.addEventListener('popstate', (e) => {
    // 모바일에서 뒤로가기 시 목록 탭으로 이동
    if (window.innerWidth <= 768) {
        const eventManager = window.eventManager;
        if (eventManager && eventManager.currentTab === 'form') {
            eventManager.switchTab('list');
        }
    }
});
