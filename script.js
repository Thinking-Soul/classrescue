
// ======================================
// CLASSRESCUE - TIMETABLE MANAGEMENT
// ======================================

// Sample timetable from AIgnite PDF

let timetable = [
    {
        id: 1,
        time: "10-11",
        start: 10,
        end: 11,
        className: "SY-A",
        subject: "DSA",
        faculty: "Patil",
        room: "301",
        changed: false
    },
    {
        id: 2,
        time: "11-12",
        start: 11,
        end: 12,
        className: "SY-A",
        subject: "DBMS Lab",
        faculty: "Kulkarni",
        room: "Lab 2",
        changed: false
    },
    {
        id: 3,
        time: "11-12",
        start: 11,
        end: 12,
        className: "SY-B",
        subject: "DSA",
        faculty: "Patil",
        room: "302",
        changed: false
    },
    {
        id: 4,
        time: "12-1",
        start: 12,
        end: 13,
        className: "SY-B",
        subject: "Maths",
        faculty: "Joshi",
        room: "302",
        changed: false
    }
];

// Available faculty and rooms from PDF

const availability = {
    teachers: {
        "Joshi": [[10, 12]],
        "Deshmukh": [[11, 13]],
        "Kulkarni": [[12, 13]]
    },

    rooms: {
        "303": [[10, 13]],
        "Lab 1": [[12, 13]]
    }
};

// Demo-only qualification mapping.
// The PDF does not specify faculty subject qualifications.
// Confirm these with the coordinator in a real deployment.

const qualifications = {
    "Deshmukh": ["DSA"],
    "Joshi": ["Maths"],
    "Kulkarni": ["DBMS Lab"]
};

let disruptionCount = 0;
let changeCount = 0;
let nextId = 5;
let history = [];
let notifications = [];
let pendingChange = null;

let unavailableTeachers = [];
let unavailableRooms = [];

// ======================================
// INITIALIZATION
// ======================================

document.getElementById("todayDate").textContent =
    new Date().toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

renderTimetable();

// ======================================
// AVAILABILITY CHECK
// ======================================

function isAvailable(resource, type, start, end) {

    const data = availability[type][resource];

    if (!data) return false;

    return data.some(period =>
        start >= period[0] && end <= period[1]
    );
}

function isUnavailable(resource, type, start, end) {

    const blocked = type === "teachers"
        ? unavailableTeachers
        : unavailableRooms;

    return blocked.some(item =>
        item.name === resource &&
        start < item.end &&
        end > item.start
    );
}

// ======================================
// CLASH DETECTION
// ======================================

function hasClash(candidate, excludeId) {

    return timetable.some(lecture => {

        if (lecture.id === excludeId) return false;

        const overlapping =
            candidate.start < lecture.end &&
            candidate.end > lecture.start;

        if (!overlapping) return false;

        // Teacher clash
        if (candidate.faculty === lecture.faculty) {
            return true;
        }

        // Class clash
        if (candidate.className === lecture.className) {
            return true;
        }

        // Room clash
        if (candidate.room === lecture.room) {
            return true;
        }

        return false;
    });
}

// ======================================
// FIND REPLACEMENT
// ======================================

function findReplacement(lecture) {

    const candidates = Object.keys(availability.teachers);

    for (const teacher of candidates) {

        if (teacher === lecture.faculty) continue;

        // Check subject qualification
        if (!qualifications[teacher]?.includes(lecture.subject)) {
            continue;
        }

        // Check teacher availability
        if (!isAvailable(
            teacher,
            "teachers",
            lecture.start,
            lecture.end
        )) continue;

        if (isUnavailable(
            teacher,
            "teachers",
            lecture.start,
            lecture.end
        )) continue;

        // Check whether another class is already assigned
        const candidate = {
            ...lecture,
            faculty: teacher
        };

        if (!hasClash(candidate, lecture.id)) {

            return {
                type: "teacher",
                value: teacher,
                reason: teacher +
                    " is available during this period, " +
                    "has the required subject qualification, " +
                    "and has no timetable clash."
            };
        }
    }

    return null;
}

// ======================================
// FIND REPLACEMENT ROOM
// ======================================

function findReplacementRoom(lecture) {

    const isLab = lecture.subject.toLowerCase().includes("lab");

    const rooms = Object.keys(availability.rooms);

    for (const room of rooms) {

        if (isLab && !room.toLowerCase().includes("lab")) {
            continue;
        }

        if (!isAvailable(
            room,
            "rooms",
            lecture.start,
            lecture.end
        )) continue;

        if (isUnavailable(
            room,
            "rooms",
            lecture.start,
            lecture.end
        )) continue;

        const candidate = {
            ...lecture,
            room: room
        };

        if (!hasClash(candidate, lecture.id)) {

            return {
                type: "room",
                value: room,
                reason: room +
                    " is available during this period " +
                    "and creates no room clash."
            };
        }
    }

    return null;
}

// ======================================
// UNDERSTAND DISRUPTION MESSAGE
// ======================================

function analyzeDisruption() {

    const input = document
        .getElementById("disruptionInput")
        .value.trim();

    const result = document.getElementById("analysisResult");

    if (!input) {
        alert("Please describe the disruption first.");
        return;
    }

    const message = input.toLowerCase();

    // Extract time from messages such as "after 11"
    const timeMatch = message.match(
        /(?:after|from|post|starting at)\s*(\d{1,2})(?::(\d{2}))?/i
    );

    const startTime = timeMatch
        ? Number(timeMatch[1]) + Number(timeMatch[2] || 0) / 60
        : 10;

    let type;
    let resource;

    if (message.includes("lab 2") ||
        message.includes("room 301") ||
        message.includes("room 302") ||
        message.includes("room 303")) {

        type = "room";

        if (message.includes("lab 2")) resource = "Lab 2";
        else if (message.includes("301")) resource = "301";
        else if (message.includes("302")) resource = "302";
        else resource = "303";

    } else {

        type = "teacher";

        const teacher = Object.keys(availability.teachers)
            .concat(["Patil"])
            .find(name => message.includes(name.toLowerCase()));

        if (!teacher) {
            result.innerHTML = `
                <div class="result-card">
                    <h3>Need more information</h3>
                    <p>Please mention the unavailable teacher or room.</p>
                </div>
            `;
            return;
        }

        resource = teacher;
    }

    const durationEnd = 13;

    if (startTime >= durationEnd || startTime < 10) {
        result.innerHTML = `
            <div class="result-card">
                <h3>Unclear time</h3>
                <p>Please provide a time between 10 AM and 1 PM.</p>
            </div>
        `;
        return;
    }

    // Find affected classes
    const affected = timetable.filter(lecture => {

        const resourceMatches = type === "teacher"
            ? lecture.faculty === resource
            : lecture.room === resource;

        return resourceMatches &&
            lecture.end > startTime;
    });

    if (affected.length === 0) {
        result.innerHTML = `
            <div class="result-card">
                <h3>No affected lectures found</h3>
                <p>Check the resource name and time.</p>
            </div>
        `;
        return;
    }

    // Record disruption
    const blockedList = type === "teacher"
        ? unavailableTeachers
        : unavailableRooms;

    blockedList.push({
        name: resource,
        start: startTime,
        end: durationEnd
    });

    disruptionCount++;

    document.getElementById("disruptionCount").textContent =
        disruptionCount;

    // Generate suggestions
    const suggestions = affected.map(lecture => {

        const replacement = type === "teacher"
            ? findReplacement(lecture)
            : findReplacementRoom(lecture);

        return {
            lecture,
            replacement
        };
    });

    pendingChange = suggestions;

    displaySuggestions(resource, type, suggestions);
}

// ======================================
// DISPLAY SUGGESTIONS
// ======================================

function displaySuggestions(resource, type, suggestions) {

    const result = document.getElementById("analysisResult");

    let html = `
        <div class="result-card">

            <h3>⚡ Disruption detected</h3>

            <p><strong>Unavailable resource:</strong> ${resource}</p>

            <p><strong>Resource type:</strong> ${type}</p>

            <p><strong>Affected lectures:</strong> ${suggestions.length}</p>

            <hr style="margin:15px 0;border:0;border-top:1px solid #ddd;">

    `;

    suggestions.forEach((item, index) => {

        const lecture = item.lecture;
        const replacement = item.replacement;

        html += `
            <div style="margin-bottom:15px">

                <h3>${lecture.className} - ${lecture.subject}</h3>

                <p>Time: ${lecture.time}</p>

                <p>Current faculty: ${lecture.faculty}</p>

                <p>Current room: ${lecture.room}</p>

        `;

        if (replacement) {

            html += `
                <p class="success-text">
                    ✓ Suggested ${replacement.type}: ${replacement.value}
                </p>

                <p>Reason: ${replacement.reason}</p>
            `;

        } else {

            html += `
                <p class="warning-text">
                    ⚠ No valid replacement found.
                </p>
            `;
        }

        html += `</div>`;
    });

    const allValid = suggestions.every(item => item.replacement);

    if (allValid) {

        html += `
            <button class="approve-btn" onclick="approveChanges()">
                ✓ Approve and update timetable
            </button>
        `;

    } else {

        html += `
            <p class="warning-text">
                Some lectures cannot be fixed.
                No timetable changes have been made.
            </p>
        `;
    }

    html += `</div>`;

    result.innerHTML = html;
}

// ======================================
// APPROVE AND UPDATE TIMETABLE
// ======================================

function approveChanges() {

    if (!pendingChange ||
        !pendingChange.every(item => item.replacement)) {
        return;
    }

    const approved = pendingChange;

    // Validate all changes together before applying them
    const proposed = timetable.map(lecture => {

        const item = approved.find(
            change => change.lecture.id === lecture.id
        );

        if (!item) return lecture;

        return {
            ...lecture,
            [item.replacement.type === "teacher"
                ? "faculty"
                : "room"]: item.replacement.value
        };
    });

    for (let i = 0; i < proposed.length; i++) {
        for (let j = i + 1; j < proposed.length; j++) {

            const a = proposed[i];
            const b = proposed[j];

            const overlap = a.start < b.end && a.end > b.start;

            if (overlap &&
                (a.faculty === b.faculty ||
                 a.className === b.className ||
                 a.room === b.room)) {

                alert("Changes rejected: a timetable clash was detected.");
                return;
            }
        }
    }

    approved.forEach(item => {

        const lecture = timetable.find(
            l => l.id === item.lecture.id
        );

        const oldValue = item.replacement.type === "teacher"
            ? lecture.faculty
            : lecture.room;

        if (item.replacement.type === "teacher") {
            lecture.faculty = item.replacement.value;
        } else {
            lecture.room = item.replacement.value;
        }

        lecture.changed = true;

        const record = {
            className: lecture.className,
            subject: lecture.subject,
            time: lecture.time,
            oldValue,
            newValue: item.replacement.value,
            type: item.replacement.type
        };

        history.push(record);

        notifications.push(record);
    });

    changeCount += approved.length;

    document.getElementById("changeCount").textContent =
        changeCount;

    renderTimetable();
    renderHistory();
    renderNotifications();

    document.getElementById("analysisResult").innerHTML = `
        <div class="result-card">
            <h3 class="success-text">✓ Timetable successfully updated!</h3>
            <p>All approved changes passed the clash validation.</p>
        </div>
    `;

    document.getElementById("disruptionInput").value = "";

    pendingChange = null;
}

// ======================================
// RENDER TIMETABLE
// ======================================

function renderTimetable() {

    const body = document.getElementById("timetableBody");

    body.innerHTML = "";

    timetable.forEach(lecture => {

        const row = document.createElement("tr");

        if (lecture.changed) {
            row.classList.add("changed");
        }

        const values = [
            lecture.time,
            lecture.className,
            lecture.subject,
            lecture.faculty,
            lecture.room
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");

        statusCell.innerHTML = lecture.changed
            ? '<span class="status updated">Updated</span>'
            : '<span class="status">Scheduled</span>';

        row.appendChild(statusCell);

        body.appendChild(row);
    });

    document.getElementById("totalLectures").textContent =
        timetable.length;
}

// ======================================
// RENDER CHANGE HISTORY
// ======================================

function renderHistory() {

    const container = document.getElementById("historyList");

    container.innerHTML = "";

    history.forEach(record => {

        const div = document.createElement("div");

        div.className = "history-item";

        div.textContent =
            record.className + " - " +
            record.subject + " (" + record.time + "): " +
            record.type + " changed from " +
            record.oldValue + " to " +
            record.newValue + ".";

        container.appendChild(div);
    });
}

// ======================================
// GENERATE STUDENT NOTIFICATIONS
// ======================================

function renderNotifications() {

    const container = document.getElementById("notificationList");

    container.innerHTML = "";

    notifications.forEach((record, index) => {

        const message =
            "Dear " + record.className + " Students,\n\n" +
            "Your " + record.subject +
            " lecture from " + record.time +
            " has a timetable change.\n\n" +
            "New " + record.type + ": " +
            record.newValue + ".\n\n" +
            "Please take note of the change.\n\n" +
            "Regards,\nClassRescue";

        const card = document.createElement("div");

        card.className = "notification-card";

        const heading = document.createElement("h3");
        heading.textContent = "📢 " + record.className + " Notice";

        const text = document.createElement("p");
        text.style.whiteSpace = "pre-line";
        text.style.marginTop = "10px";
        text.textContent = message;

        const button = document.createElement("button");
        button.textContent = "Copy notice";

        button.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(message);
                button.textContent = "Copied!";
            } catch {
                alert("Please copy the notice manually.");
            }
        });

        card.appendChild(heading);
        card.appendChild(text);
        card.appendChild(button);

        container.appendChild(card);
    });
}
