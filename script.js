// Class Schedule Manager Application
class ScheduleManager {
    constructor() {
        this.sections = JSON.parse(localStorage.getItem('sections')) || [];
        this.abDayCalendar = JSON.parse(localStorage.getItem('abDayCalendar')) || {};
        this.currentView = 'dashboard';
        this.currentDate = new Date();
        this.currentCalendarDate = new Date();
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updateCurrentDate();
        this.showView('dashboard');
        this.updateStats();
        this.renderCurrentClasses();
        this.initializeCalendar();
    }

    // Data Management
    saveData() {
        localStorage.setItem('sections', JSON.stringify(this.sections));
        localStorage.setItem('abDayCalendar', JSON.stringify(this.abDayCalendar));
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // Event Listeners Setup
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                this.showView(section);
            });
        });

        // Modal controls
        document.getElementById('add-section-btn').addEventListener('click', () => this.openSectionModal());
        document.getElementById('create-section-btn').addEventListener('click', () => this.openSectionModal());
        document.getElementById('close-modal').addEventListener('click', () => this.closeSectionModal());
        document.getElementById('cancel-section').addEventListener('click', () => this.closeSectionModal());
        
        // Form submission
        document.getElementById('section-form').addEventListener('submit', (e) => this.handleSectionSubmit(e));
        
        // Schedule type change
        document.getElementById('schedule-type').addEventListener('change', (e) => this.handleScheduleTypeChange(e));
        
        // Time validation
        document.getElementById('start-time').addEventListener('change', () => this.validateTimes());
        document.getElementById('end-time').addEventListener('change', () => this.validateTimes());
        
        // Calendar navigation
        document.getElementById('prev-month').addEventListener('click', () => this.changeMonth(-1));
        document.getElementById('next-month').addEventListener('click', () => this.changeMonth(1));
        
        // Schedule date picker
        document.getElementById('schedule-date-picker').addEventListener('change', (e) => this.updateScheduleView(e.target.value));
        
        // Conflict modal
        document.getElementById('cancel-conflict').addEventListener('click', () => this.closeConflictModal());
        document.getElementById('override-conflict').addEventListener('click', () => this.overrideConflict());
        
        // Click outside modal to close
        document.getElementById('section-modal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeSectionModal();
        });
        
        document.getElementById('conflict-modal').addEventListener('click', (e) => {
            if (e.target === e.currentTarget) this.closeConflictModal();
        });
    }

    // View Management
    showView(viewName) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-section="${viewName}"]`).classList.add('active');

        // Hide all views
        document.querySelectorAll('.view-container').forEach(view => {
            view.classList.add('hidden');
        });

        // Show selected view
        document.getElementById(`${viewName}-view`).classList.remove('hidden');
        this.currentView = viewName;

        // Load view-specific content
        switch (viewName) {
            case 'dashboard':
                this.renderCurrentClasses();
                this.updateStats();
                break;
            case 'sections':
                this.renderSectionsList();
                break;
            case 'calendar':
                this.renderCalendar();
                break;
            case 'schedule':
                this.renderScheduleView();
                break;
            case 'rosters':
                this.renderRostersView();
                break;
        }
    }

    // Date and Time Management
    updateCurrentDate() {
        const now = new Date();
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        document.getElementById('current-date-display').textContent = now.toLocaleDateString('en-US', options);
        
        // Update day type indicator
        this.updateDayTypeIndicator();
    }

    updateDayTypeIndicator() {
        const today = this.formatDate(new Date());
        const dayType = this.getDayType(today);
        const indicator = document.getElementById('current-day-type');
        
        if (dayType) {
            indicator.textContent = dayType === 'a' ? 'A Day' : 'B Day';
            indicator.className = `day-type ${dayType}-day`;
        } else {
            indicator.textContent = 'No School';
            indicator.className = 'day-type no-school';
        }
    }

    formatDate(date) {
        return date.toISOString().split('T')[0];
    }

    getDayType(dateStr) {
        return this.abDayCalendar[dateStr] || null;
    }

    isWeekend(date) {
        const day = date.getDay();
        return day === 0 || day === 6; // Sunday or Saturday
    }

    // Section Management
    openSectionModal(section = null) {
        const modal = document.getElementById('section-modal');
        const form = document.getElementById('section-form');
        const title = document.getElementById('modal-title');
        
        if (section) {
            title.textContent = 'Edit Section';
            this.populateForm(section);
        } else {
            title.textContent = 'Create New Section';
            form.reset();
        }
        
        this.clearValidationMessages();
        modal.classList.remove('hidden');
        document.getElementById('course-name').focus();
    }

    closeSectionModal() {
        document.getElementById('section-modal').classList.add('hidden');
        document.getElementById('section-form').reset();
        this.clearValidationMessages();
    }

    populateForm(section) {
        const form = document.getElementById('section-form');
        const formData = new FormData(form);
        
        Object.keys(section).forEach(key => {
            const input = form.querySelector(`[name="${key}"]`);
            if (input) {
                if (input.type === 'checkbox') {
                    input.checked = section[key];
                } else {
                    input.value = section[key];
                }
            }
        });
        
        // Handle custom days
        if (section.scheduleType === 'custom' && section.days) {
            section.days.forEach(day => {
                const checkbox = form.querySelector(`[name="days"][value="${day}"]`);
                if (checkbox) checkbox.checked = true;
            });
        }
        
        this.handleScheduleTypeChange({ target: { value: section.scheduleType } });
    }

    handleScheduleTypeChange(e) {
        const customDays = document.getElementById('custom-days');
        if (e.target.value === 'custom') {
            customDays.classList.remove('hidden');
        } else {
            customDays.classList.add('hidden');
            // Uncheck all day checkboxes
            customDays.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
        }
    }

    handleSectionSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const sectionData = this.extractFormData(formData);
        
        // Validate the section
        const validation = this.validateSection(sectionData);
        if (!validation.valid) {
            this.showValidationMessages(validation.errors);
            return;
        }
        
        // Check for conflicts
        const conflicts = this.checkConflicts(sectionData);
        if (conflicts.length > 0) {
            this.showConflictModal(conflicts, sectionData);
            return;
        }
        
        this.saveSection(sectionData);
    }

    extractFormData(formData) {
        const section = {
            id: this.generateId(),
            courseName: formData.get('courseName'),
            sectionCode: formData.get('sectionCode'),
            subjectArea: formData.get('subjectArea'),
            gradeLevel: formData.get('gradeLevel'),
            classroom: formData.get('classroom'),
            maxStudents: parseInt(formData.get('maxStudents')),
            currentStudents: 0,
            scheduleType: formData.get('scheduleType'),
            startTime: formData.get('startTime'),
            endTime: formData.get('endTime'),
            days: [],
            createdAt: new Date().toISOString()
        };

        // Handle days based on schedule type
        switch (section.scheduleType) {
            case 'daily':
                section.days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
                break;
            case 'a-day':
                section.days = ['a-day'];
                break;
            case 'b-day':
                section.days = ['b-day'];
                break;
            case 'custom':
                section.days = formData.getAll('days');
                break;
        }

        return section;
    }

    validateSection(section) {
        const errors = [];

        // Required field validation
        if (!section.courseName.trim()) errors.push('Course name is required');
        if (!section.sectionCode.trim()) errors.push('Section code is required');
        if (!section.subjectArea) errors.push('Subject area is required');
        if (!section.gradeLevel) errors.push('Grade level is required');
        if (!section.classroom.trim()) errors.push('Classroom is required');
        if (!section.maxStudents || section.maxStudents < 1) errors.push('Valid max students count is required');
        if (!section.scheduleType) errors.push('Schedule type is required');
        if (!section.startTime) errors.push('Start time is required');
        if (!section.endTime) errors.push('End time is required');

        // Time validation
        if (section.startTime && section.endTime) {
            const start = new Date(`2000-01-01T${section.startTime}`);
            const end = new Date(`2000-01-01T${section.endTime}`);
            if (start >= end) {
                errors.push('End time must be after start time');
            }
            
            const duration = (end - start) / (1000 * 60); // minutes
            if (duration < 30) {
                errors.push('Class duration must be at least 30 minutes');
            }
        }

        // Days validation for custom schedule
        if (section.scheduleType === 'custom' && section.days.length === 0) {
            errors.push('At least one day must be selected for custom schedule');
        }

        // Unique section code validation
        const existing = this.sections.find(s => s.sectionCode === section.sectionCode && s.id !== section.id);
        if (existing) {
            errors.push('Section code must be unique');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    checkConflicts(section) {
        const conflicts = [];

        this.sections.forEach(existingSection => {
            if (existingSection.id === section.id) return; // Skip self when editing

            // Check time and day overlaps
            const hasTimeOverlap = this.checkTimeOverlap(section, existingSection);
            const hasDayOverlap = this.checkDayOverlap(section, existingSection);

            if (hasTimeOverlap && hasDayOverlap) {
                conflicts.push({
                    type: 'schedule',
                    section: existingSection,
                    message: `Time conflict with ${existingSection.courseName} (${existingSection.sectionCode})`
                });
            }

            // Check classroom conflicts
            if (section.classroom === existingSection.classroom && hasTimeOverlap && hasDayOverlap) {
                conflicts.push({
                    type: 'classroom',
                    section: existingSection,
                    message: `Classroom conflict with ${existingSection.courseName} in ${existingSection.classroom}`
                });
            }
        });

        return conflicts;
    }

    checkTimeOverlap(section1, section2) {
        const start1 = new Date(`2000-01-01T${section1.startTime}`);
        const end1 = new Date(`2000-01-01T${section1.endTime}`);
        const start2 = new Date(`2000-01-01T${section2.startTime}`);
        const end2 = new Date(`2000-01-01T${section2.endTime}`);

        return start1 < end2 && start2 < end1;
    }

    checkDayOverlap(section1, section2) {
        return section1.days.some(day => section2.days.includes(day));
    }

    showValidationMessages(errors) {
        const container = document.getElementById('validation-messages');
        container.innerHTML = errors.map(error => `<div>• ${error}</div>`).join('');
        container.classList.remove('hidden');
    }

    clearValidationMessages() {
        const container = document.getElementById('validation-messages');
        container.classList.add('hidden');
        container.innerHTML = '';
    }

    showConflictModal(conflicts, sectionData) {
        const modal = document.getElementById('conflict-modal');
        const details = document.getElementById('conflict-details');
        
        details.innerHTML = `
            <h4>The following conflicts were detected:</h4>
            <ul style="margin: 1rem 0; padding-left: 1.5rem;">
                ${conflicts.map(conflict => `<li>${conflict.message}</li>`).join('')}
            </ul>
            <p><strong>Do you want to override these conflicts and save the section anyway?</strong></p>
        `;
        
        // Store the section data for potential override
        this.pendingSection = sectionData;
        modal.classList.remove('hidden');
    }

    closeConflictModal() {
        document.getElementById('conflict-modal').classList.add('hidden');
        this.pendingSection = null;
    }

    overrideConflict() {
        if (this.pendingSection) {
            this.saveSection(this.pendingSection);
            this.closeConflictModal();
        }
    }

    saveSection(sectionData) {
        // Check if editing existing section
        const existingIndex = this.sections.findIndex(s => s.id === sectionData.id);
        
        if (existingIndex >= 0) {
            this.sections[existingIndex] = { ...this.sections[existingIndex], ...sectionData };
        } else {
            this.sections.push(sectionData);
        }
        
        this.saveData();
        this.closeSectionModal();
        this.updateStats();
        this.renderCurrentClasses();
        
        // Refresh current view
        this.showView(this.currentView);
        
        // Show success message
        this.showNotification('Section saved successfully!', 'success');
    }

    deleteSection(sectionId) {
        if (confirm('Are you sure you want to delete this section?')) {
            this.sections = this.sections.filter(s => s.id !== sectionId);
            this.saveData();
            this.updateStats();
            this.renderCurrentClasses();
            this.showView(this.currentView);
            this.showNotification('Section deleted successfully!', 'success');
        }
    }

    // Calendar Management
    initializeCalendar() {
        // Set default A/B pattern if calendar is empty
        if (Object.keys(this.abDayCalendar).length === 0) {
            this.generateDefaultABPattern();
        }
    }

    generateDefaultABPattern() {
        const startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 1); // Start from last month
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + 6); // Go 6 months ahead
        
        let isADay = true;
        const currentDate = new Date(startDate);
        
        while (currentDate <= endDate) {
            if (!this.isWeekend(currentDate)) {
                const dateStr = this.formatDate(currentDate);
                this.abDayCalendar[dateStr] = isADay ? 'a' : 'b';
                isADay = !isADay;
            }
            currentDate.setDate(currentDate.getDate() + 1);
        }
        
        this.saveData();
    }

    changeMonth(direction) {
        this.currentCalendarDate.setMonth(this.currentCalendarDate.getMonth() + direction);
        this.renderCalendar();
    }

    renderCalendar() {
        const monthYear = document.getElementById('month-year-display');
        const grid = document.getElementById('calendar-grid');
        
        const year = this.currentCalendarDate.getFullYear();
        const month = this.currentCalendarDate.getMonth();
        
        monthYear.textContent = new Date(year, month).toLocaleDateString('en-US', { 
            month: 'long', 
            year: 'numeric' 
        });
        
        // Clear grid
        grid.innerHTML = '';
        
        // Add day headers
        const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayHeaders.forEach(day => {
            const header = document.createElement('div');
            header.className = 'calendar-day-header';
            header.textContent = day;
            grid.appendChild(header);
        });
        
        // Calculate calendar dates
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startDate = new Date(firstDay);
        startDate.setDate(startDate.getDate() - firstDay.getDay());
        
        const today = new Date();
        const todayStr = this.formatDate(today);
        
        // Generate calendar days
        for (let i = 0; i < 42; i++) { // 6 weeks
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + i);
            
            const dateStr = this.formatDate(date);
            const dayElement = document.createElement('div');
            dayElement.className = 'calendar-day';
            dayElement.textContent = date.getDate();
            
            // Add classes
            if (date.getMonth() !== month) {
                dayElement.classList.add('other-month');
            }
            
            if (dateStr === todayStr) {
                dayElement.classList.add('today');
            }
            
            if (this.isWeekend(date)) {
                dayElement.classList.add('weekend');
            } else {
                const dayType = this.getDayType(dateStr);
                if (dayType === 'a') {
                    dayElement.classList.add('a-day');
                } else if (dayType === 'b') {
                    dayElement.classList.add('b-day');
                } else {
                    dayElement.classList.add('no-school');
                }
            }
            
            // Add click handler for non-weekend days
            if (!this.isWeekend(date) && date.getMonth() === month) {
                dayElement.addEventListener('click', () => this.toggleDayType(dateStr, dayElement));
            }
            
            grid.appendChild(dayElement);
        }
    }

    toggleDayType(dateStr, element) {
        const currentType = this.getDayType(dateStr);
        let newType;
        
        // Cycle through: A Day -> B Day -> No School -> A Day
        switch (currentType) {
            case 'a':
                newType = 'b';
                break;
            case 'b':
                newType = null; // No school
                break;
            default:
                newType = 'a';
                break;
        }
        
        // Update data
        if (newType) {
            this.abDayCalendar[dateStr] = newType;
        } else {
            delete this.abDayCalendar[dateStr];
        }
        
        // Update visual
        element.className = 'calendar-day';
        if (newType === 'a') {
            element.classList.add('a-day');
        } else if (newType === 'b') {
            element.classList.add('b-day');
        } else {
            element.classList.add('no-school');
        }
        
        this.saveData();
        this.updateDayTypeIndicator();
        this.renderCurrentClasses();
    }

    // Dashboard and Display
    updateStats() {
        document.getElementById('total-sections').textContent = this.sections.length;
        
        const todayClasses = this.getTodayClasses();
        document.getElementById('today-classes').textContent = todayClasses.length;
        
        const totalStudents = this.sections.reduce((sum, section) => sum + section.currentStudents, 0);
        document.getElementById('total-students').textContent = totalStudents;
        
        // Count conflicts (simplified)
        let conflictsCount = 0;
        this.sections.forEach(section => {
            const conflicts = this.checkConflicts(section);
            conflictsCount += conflicts.length;
        });
        document.getElementById('conflicts-count').textContent = Math.floor(conflictsCount / 2); // Divide by 2 to avoid double counting
    }

    getTodayClasses() {
        const today = new Date();
        const todayStr = this.formatDate(today);
        const dayType = this.getDayType(todayStr);
        const dayName = today.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        
        if (this.isWeekend(today) || !dayType) {
            return [];
        }
        
        return this.sections.filter(section => {
            if (section.scheduleType === 'daily') {
                return section.days.includes(dayName);
            } else if (section.scheduleType === 'a-day') {
                return dayType === 'a';
            } else if (section.scheduleType === 'b-day') {
                return dayType === 'b';
            } else if (section.scheduleType === 'custom') {
                return section.days.includes(dayName);
            }
            return false;
        });
    }

    renderCurrentClasses() {
        const container = document.getElementById('current-classes');
        const todayClasses = this.getTodayClasses();
        
        if (todayClasses.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-calendar-times"></i>
                    <h3>No Classes Today</h3>
                    <p>You don't have any classes scheduled for today.</p>
                </div>
            `;
            return;
        }
        
        // Sort classes by start time
        todayClasses.sort((a, b) => a.startTime.localeCompare(b.startTime));
        
        const now = new Date();
        const currentTime = now.toTimeString().substr(0, 5);
        
        container.innerHTML = todayClasses.map(section => {
            const status = this.getClassStatus(section, currentTime);
            const enrollmentPercent = (section.currentStudents / section.maxStudents) * 100;
            
            return `
                <div class="class-card ${section.scheduleType}" data-section-id="${section.id}">
                    <div class="class-header">
                        <div>
                            <div class="class-title">${section.courseName}</div>
                            <div class="class-code">${section.sectionCode}</div>
                        </div>
                        <div class="class-status ${status.class}">${status.text}</div>
                    </div>
                    
                    <div class="class-details">
                        <div class="detail-item">
                            <i class="fas fa-clock"></i>
                            <span>${this.formatTime(section.startTime)} - ${this.formatTime(section.endTime)}</span>
                        </div>
                        <div class="detail-item">
                            <i class="fas fa-map-marker-alt"></i>
                            <span>${section.classroom}</span>
                        </div>
                        <div class="detail-item">
                            <i class="fas fa-users"></i>
                            <span>${section.currentStudents}/${section.maxStudents} students</span>
                        </div>
                        <div class="detail-item">
                            <i class="fas fa-tag"></i>
                            <span>${section.subjectArea}</span>
                        </div>
                    </div>
                    
                    <div class="class-actions">
                        <button class="btn btn-small btn-secondary" onclick="scheduleManager.editSection('${section.id}')">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn btn-small btn-secondary" onclick="scheduleManager.viewRoster('${section.id}')">
                            <i class="fas fa-users"></i> Roster
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    getClassStatus(section, currentTime) {
        if (currentTime < section.startTime) {
            return { class: 'status-upcoming', text: 'Upcoming' };
        } else if (currentTime >= section.startTime && currentTime <= section.endTime) {
            return { class: 'status-current', text: 'In Progress' };
        } else {
            return { class: 'status-completed', text: 'Completed' };
        }
    }

    formatTime(time24) {
        const [hours, minutes] = time24.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const hour12 = hour % 12 || 12;
        return `${hour12}:${minutes} ${ampm}`;
    }

    // Sections List View
    renderSectionsList() {
        const container = document.getElementById('sections-list');
        
        if (this.sections.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-chalkboard-teacher"></i>
                    <h3>No Sections Created</h3>
                    <p>Create your first section to start managing your class schedule.</p>
                    <button class="btn btn-primary" onclick="scheduleManager.openSectionModal()">
                        <i class="fas fa-plus"></i> Create Section
                    </button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = this.sections.map(section => `
            <div class="section-item">
                <div class="section-info">
                    <div class="section-name">${section.courseName}</div>
                    <div class="section-meta">
                        <span><i class="fas fa-code"></i> ${section.sectionCode}</span>
                        <span><i class="fas fa-clock"></i> ${this.formatTime(section.startTime)} - ${this.formatTime(section.endTime)}</span>
                        <span><i class="fas fa-map-marker-alt"></i> ${section.classroom}</span>
                        <span><i class="fas fa-users"></i> ${section.currentStudents}/${section.maxStudents}</span>
                        <span><i class="fas fa-calendar"></i> ${this.getScheduleDescription(section)}</span>
                    </div>
                </div>
                <div class="section-actions">
                    <button class="btn btn-small btn-secondary" onclick="scheduleManager.editSection('${section.id}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn btn-small btn-secondary" onclick="scheduleManager.viewRoster('${section.id}')">
                        <i class="fas fa-users"></i> Roster
                    </button>
                    <button class="btn btn-small btn-secondary" onclick="scheduleManager.deleteSection('${section.id}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        `).join('');
    }

    getScheduleDescription(section) {
        switch (section.scheduleType) {
            case 'daily':
                return 'Daily (M-F)';
            case 'a-day':
                return 'A Day Only';
            case 'b-day':
                return 'B Day Only';
            case 'custom':
                return `Custom (${section.days.join(', ')})`;
            default:
                return section.scheduleType;
        }
    }

    editSection(sectionId) {
        const section = this.sections.find(s => s.id === sectionId);
        if (section) {
            this.openSectionModal(section);
        }
    }

    viewRoster(sectionId) {
        this.showView('rosters');
        // Focus on specific section roster (implement in roster view)
    }

    // Schedule Timeline View
    renderScheduleView() {
        const datePicker = document.getElementById('schedule-date-picker');
        const timeline = document.getElementById('schedule-timeline');
        
        // Set date picker to today if not set
        if (!datePicker.value) {
            datePicker.value = this.formatDate(new Date());
        }
        
        this.updateScheduleView(datePicker.value);
    }

    updateScheduleView(dateStr) {
        const timeline = document.getElementById('schedule-timeline');
        const selectedDate = new Date(dateStr);
        const dayType = this.getDayType(dateStr);
        const dayName = selectedDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        
        if (this.isWeekend(selectedDate)) {
            timeline.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-calendar-times"></i>
                    <h3>Weekend</h3>
                    <p>No classes scheduled on weekends.</p>
                </div>
            `;
            return;
        }
        
        if (!dayType) {
            timeline.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-calendar-times"></i>
                    <h3>No School</h3>
                    <p>No classes scheduled for this date.</p>
                </div>
            `;
            return;
        }
        
        // Get classes for this date
        const dateClasses = this.sections.filter(section => {
            if (section.scheduleType === 'daily') {
                return section.days.includes(dayName);
            } else if (section.scheduleType === 'a-day') {
                return dayType === 'a';
            } else if (section.scheduleType === 'b-day') {
                return dayType === 'b';
            } else if (section.scheduleType === 'custom') {
                return section.days.includes(dayName);
            }
            return false;
        });
        
        if (dateClasses.length === 0) {
            timeline.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-calendar-times"></i>
                    <h3>No Classes</h3>
                    <p>No classes scheduled for this date.</p>
                </div>
            `;
            return;
        }
        
        // Sort by start time
        dateClasses.sort((a, b) => a.startTime.localeCompare(b.startTime));
        
        timeline.innerHTML = dateClasses.map(section => `
            <div class="timeline-item">
                <div class="timeline-time">${this.formatTime(section.startTime)}</div>
                <div class="timeline-class">
                    <div class="class-card ${section.scheduleType}">
                        <div class="class-header">
                            <div>
                                <div class="class-title">${section.courseName}</div>
                                <div class="class-code">${section.sectionCode}</div>
                            </div>
                        </div>
                        <div class="class-details">
                            <div class="detail-item">
                                <i class="fas fa-clock"></i>
                                <span>${this.formatTime(section.startTime)} - ${this.formatTime(section.endTime)}</span>
                            </div>
                            <div class="detail-item">
                                <i class="fas fa-map-marker-alt"></i>
                                <span>${section.classroom}</span>
                            </div>
                            <div class="detail-item">
                                <i class="fas fa-users"></i>
                                <span>${section.currentStudents}/${section.maxStudents} students</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
    }

    // Student Rosters View
    renderRostersView() {
        const container = document.getElementById('rosters-grid');
        
        if (this.sections.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-users"></i>
                    <h3>No Sections</h3>
                    <p>Create sections to manage student rosters.</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = this.sections.map(section => `
            <div class="section-item">
                <div class="section-info">
                    <div class="section-name">${section.courseName}</div>
                    <div class="section-meta">
                        <span><i class="fas fa-code"></i> ${section.sectionCode}</span>
                        <span><i class="fas fa-users"></i> ${section.currentStudents}/${section.maxStudents} students</span>
                        <span><i class="fas fa-percentage"></i> ${Math.round((section.currentStudents / section.maxStudents) * 100)}% full</span>
                    </div>
                </div>
                <div class="section-actions">
                    <button class="btn btn-small btn-primary" onclick="scheduleManager.manageRoster('${section.id}')">
                        <i class="fas fa-users"></i> Manage Roster
                    </button>
                    <button class="btn btn-small btn-secondary" onclick="scheduleManager.addStudent('${section.id}')">
                        <i class="fas fa-user-plus"></i> Add Student
                    </button>
                </div>
            </div>
        `).join('');
    }

    manageRoster(sectionId) {
        // Placeholder for roster management functionality
        this.showNotification('Roster management feature coming soon!', 'info');
    }

    addStudent(sectionId) {
        const section = this.sections.find(s => s.id === sectionId);
        if (section && section.currentStudents < section.maxStudents) {
            section.currentStudents++;
            this.saveData();
            this.updateStats();
            this.renderRostersView();
            this.showNotification('Student added successfully!', 'success');
        } else {
            this.showNotification('Section is at maximum capacity!', 'error');
        }
    }

    // Time validation helper
    validateTimes() {
        const startTime = document.getElementById('start-time').value;
        const endTime = document.getElementById('end-time').value;
        
        if (startTime && endTime) {
            const start = new Date(`2000-01-01T${startTime}`);
            const end = new Date(`2000-01-01T${endTime}`);
            
            if (start >= end) {
                this.showValidationMessages(['End time must be after start time']);
                return false;
            }
            
            const duration = (end - start) / (1000 * 60); // minutes
            if (duration < 30) {
                this.showValidationMessages(['Class duration must be at least 30 minutes']);
                return false;
            }
            
            this.clearValidationMessages();
            return true;
        }
        
        return true;
    }

    // Notification system
    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas fa-${this.getNotificationIcon(type)}"></i>
                <span>${message}</span>
            </div>
        `;
        
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${this.getNotificationColor(type)};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 0.5rem;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1100;
            transform: translateX(100%);
            transition: transform 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);
        
        // Animate out and remove
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    getNotificationIcon(type) {
        switch (type) {
            case 'success': return 'check-circle';
            case 'error': return 'exclamation-circle';
            case 'warning': return 'exclamation-triangle';
            default: return 'info-circle';
        }
    }

    getNotificationColor(type) {
        switch (type) {
            case 'success': return '#10b981';
            case 'error': return '#ef4444';
            case 'warning': return '#f59e0b';
            default: return '#3b82f6';
        }
    }
}

// Initialize the application
let scheduleManager;
document.addEventListener('DOMContentLoaded', () => {
    scheduleManager = new ScheduleManager();
});