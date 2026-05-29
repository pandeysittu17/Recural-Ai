// app.js - Recural AI Connected Production Shell
document.addEventListener("DOMContentLoaded", () => {
    console.log("🧬 Recural AI Session Shell Initialized.");

    // 🔥 PRODUCTION CONFIGURATION: Points directly to your live Render server
    const BASE_URL = "https://recura-backend.onrender.com";

    const agentSelectorTrigger = document.getElementById("agent-selector-trigger");
    const agentDropdown = document.getElementById("agent-dropdown");
    const currentAgentDisplay = document.getElementById("current-agent-display");
    const workspaceMode = document.getElementById("workspace-mode");
    const btnSubmitQuery = document.getElementById("btn-submit-query");
    const workspaceInput = document.getElementById("workspace-input");
    const outputStreamLog = document.getElementById("output-stream-log");
    const btnNewChat = document.getElementById("btn-new-chat");
    const sidebarSessionsContainer = document.getElementById("sidebar-sessions-container");
    
    let activeAgentNode = "personal";
    let currentActiveSessionId = null; 

    // Refresh recent session list on load
    refreshSidebarSessions();

    // Dropdown Actions
    agentSelectorTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        agentDropdown.style.display = agentDropdown.style.display === "block" ? "none" : "block";
    });
    document.addEventListener("click", () => { agentDropdown.style.display = "none"; });

    document.querySelectorAll(".dropdown-item").forEach(item => {
        item.addEventListener("click", (e) => {
            document.querySelectorAll(".dropdown-item").forEach(d => d.classList.remove("active"));
            e.target.classList.add("active");
            activeAgentNode = e.target.getAttribute("data-agent");
            currentAgentDisplay.innerText = e.target.innerText;
            injectSystemLog(`Switched channel node to: <b>${e.target.innerText}</b>`);
        });
    });

    // Reset Workspace for New Chat Session
    btnNewChat.addEventListener("click", () => {
        currentActiveSessionId = null; 
        outputStreamLog.innerHTML = `
            <div class="system-bubble">
                <p>🧬 <b>New Workspace Core Spun Up:</b> Direct a prompt to generate a new automated session logic lane.</p>
            </div>`;
        document.querySelectorAll(".history-item").forEach(h => h.classList.remove("active-session"));
    });

    // Submit Query Actions
    btnSubmitQuery.addEventListener("click", executeQueryAction);
    workspaceInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            executeQueryAction();
        }
    });

    async function executeQueryAction() {
        const queryText = workspaceInput.value.trim();
        if (!queryText) return;

        renderMessageBubble(queryText, "user-bubble");
        workspaceInput.value = "";

        const loadingId = injectSystemLog("Synchronizing matrix logs with Recural core servers...");

        try {
            const response = await fetch(`${BASE_URL}/api/execute-chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session_id: currentActiveSessionId, 
                    agent_name: activeAgentNode,
                    mode: workspaceMode.value,
                    user_query: queryText
                })
            });
            
            const data = await response.json();
            document.getElementById(loadingId)?.remove();

            if (response.ok && data.success) {
                renderMessageBubble(data.payload, "ai-bubble");
                
                if (data.is_new_session) {
                    currentActiveSessionId = data.session_id;
                    refreshSidebarSessions(); 
                }
            } else {
                renderMessageBubble(`❌ <b>Processing Exception:</b> ${data.detail || "Aborted."}`, "ai-bubble");
            }
        } catch (err) {
            document.getElementById(loadingId)?.remove();
            renderMessageBubble("❌ <b>Network Boundary Error:</b> Connection to Server Node broken.", "ai-bubble");
        }
    }

    async function refreshSidebarSessions() {
        try {
            const response = await fetch(`${BASE_URL}/api/get-sessions`);
            const data = await response.json();
            
            sidebarSessionsContainer.innerHTML = ""; 
            
            data.sessions.forEach(session => {
                const button = document.createElement("button");
                button.className = "history-item";
                if (session.session_id === currentActiveSessionId) {
                    button.classList.add("active-session");
                }
                button.setAttribute("data-id", session.session_id);
                button.innerHTML = `<i class="fa-regular fa-message" style="margin-right:8px;"></i> ${session.title}`;
                
                button.addEventListener("click", () => loadConversationThread(session.session_id));
                sidebarSessionsContainer.appendChild(button);
            });
        } catch (e) {
            console.log("Sidebar waiting for server initialization.");
        }
    }

    async function loadConversationThread(sessionId) {
        currentActiveSessionId = sessionId;
        
        document.querySelectorAll(".history-item").forEach(h => {
            h.classList.remove("active-session");
            if(h.getAttribute("data-id") === sessionId) h.classList.add("active-session");
        });

        outputStreamLog.innerHTML = ""; 
        injectSystemLog("🧬 Syncing historical log frames from Recural Data Vault...");

        try {
            const response = await fetch(`${BASE_URL}/api/get-session-messages/${sessionId}`);
            const data = await response.json();
            
            outputStreamLog.innerHTML = ""; 
            
            data.messages.forEach(msg => {
                const bubbleClass = msg.role === "user" ? "user-bubble" : "ai-bubble";
                renderMessageBubble(msg.content, bubbleClass);
            });
        } catch (err) {
            injectSystemLog("Exception reading back log frames pipeline.");
        }
    }

    function parseMarkdownToHTML(text) {
        let cleanText = text;
        cleanText = cleanText.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
        cleanText = cleanText.replace(/^\*\s(.*)$/gm, "• $1");
        cleanText = cleanText.replace(/\n/g, "<br>");
        return cleanText;
    }

    function renderMessageBubble(text, className) {
        const div = document.createElement("div");
        div.className = `msg-bubble ${className}`;
        
        if (className === "ai-bubble") {
            div.innerHTML = parseMarkdownToHTML(text);
        } else {
            div.innerHTML = text.replace(/\n/g, "<br>");
        }
        
        outputStreamLog.appendChild(div);
        outputStreamLog.scrollTop = outputStreamLog.scrollHeight;
    }

    function injectSystemLog(htmlContent) {
        const logId = "log-" + Date.now();
        const div = document.createElement("div");
        div.id = logId;
        div.className = "system-bubble";
        div.innerHTML = `<p>${htmlContent}</p>`;
        outputStreamLog.appendChild(div);
        outputStreamLog.scrollTop = outputStreamLog.scrollHeight;
        return logId;
    }
});