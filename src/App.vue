<script setup>
import { ref, onMounted, nextTick, computed } from 'vue';
import { marked } from 'marked';
import { 
    Settings, 
    CheckSquare, 
    Code, 
    FileUp, 
    X, 
    PenLine, 
    Sun, 
    Moon,
    ChevronDown,
    Check,
    Lock,
    Users,
    Globe,
    Eye,
    EyeOff,
    Trash2,
    Maximize2,
    Minimize2
} from 'lucide-vue-next';

const apiUrl = ref('');
const token = ref('');
const showToken = ref(false);
const content = ref('');
const showSettings = ref(false);
const visibility = ref('PRIVATE');
const showVisibilityMenu = ref(false);
const loading = ref(false);
const settingsLoading = ref(false);
const files = ref([]); // 存储文件路径
const textareaRef = ref(null);
const isResizing = ref(false);
const inputWidth = ref(50); // 百分比

const startResize = (e) => {
    isResizing.value = true;
    document.addEventListener('mousemove', handleResize);
    document.addEventListener('mouseup', stopResize);
    // 调整大小时给 body 添加样式以防止选中
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
};

const handleResize = (e) => {
    if (!isResizing.value) return;
    const container = document.querySelector('.textarea-wrapper');
    if (!container) return;
    
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width;
    
    // 计算百分比，限制在 20% 到 80% 之间
    let percentage = (x / width) * 100;
    percentage = Math.max(20, Math.min(80, percentage));
    
    inputWidth.value = percentage;
};

const stopResize = () => {
    isResizing.value = false;
    document.removeEventListener('mousemove', handleResize);
    document.removeEventListener('mouseup', stopResize);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
};

const isDark = ref(false);
const showPreview = ref(false);

const previewHtml = computed(() => {
    return marked(content.value || '');
});

// Toast 状态
const toast = ref({
    show: false,
    message: '',
    type: 'info'
});

const showToast = (message, type = 'info') => {
    toast.value = { show: true, message, type };
    setTimeout(() => {
        toast.value.show = false;
    }, 3000);
    
    // 同时尝试使用 uTools 原生通知作为备选
    if (window.utools) {
        window.utools.showNotification(message);
    }
};

// 加载设置
const loadSettings = () => {
  if (!window.utools) return;
  const dbConfig = window.utools.db.get('memos_config');
  if (dbConfig) {
    apiUrl.value = dbConfig.data.apiUrl;
    token.value = dbConfig.data.token;
  } else {
    showSettings.value = true;
  }
};

onMounted(() => {
  if (window.utools) {
    loadSettings();
    
    // 检查系统主题
    isDark.value = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    window.utools.onPluginEnter(({ code, type, payload }) => {
      // 聚焦输入框
      nextTick(() => {
        if (textareaRef.value) textareaRef.value.focus();
      });
    });
  }

  // 处理文件拖拽
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    for (const f of e.dataTransfer.files) {
        if (f.path) files.value.push(f.path);
    }
  });
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  
  // 点击外部关闭下拉菜单
  document.addEventListener('click', (e) => {
      const wrapper = document.querySelector('.select-wrapper');
      if (wrapper && !wrapper.contains(e.target)) {
          showVisibilityMenu.value = false;
      }
  });
});

const testConnection = async () => {
  if (!apiUrl.value || !token.value) {
    showToast('请填写 API URL 和 Token', 'error');
    return;
  }
  
  settingsLoading.value = true;
  try {
      await window.services.checkAuth(apiUrl.value, token.value);
      showToast('连接成功', 'success');
  } catch (e) {
      let msg = '连接失败';
      if (e.message) {
          if (e.message.includes('401')) msg = '认证失败：Token 无效';
          else if (e.message.includes('404')) msg = '连接失败：API 地址错误';
          else if (e.message.includes('Network Error') || e.message.includes('ECONNREFUSED')) msg = '连接失败：无法访问服务器';
          else msg = '连接失败: ' + e.message;
      }
      showToast(msg, 'error');
  } finally {
      settingsLoading.value = false;
  }
}

const toggleTheme = () => {
    isDark.value = !isDark.value;
    // 可以保存此偏好设置
}

const saveSettings = async () => {
  if (!apiUrl.value || !token.value) {
    showToast('请填写 API URL 和 Token', 'error');
    return;
  }
  
  settingsLoading.value = true;
  
  try {
      // 先验证连接
      await window.services.checkAuth(apiUrl.value, token.value);
      
      const item = window.utools.db.get('memos_config');
      window.utools.db.put({
        _id: 'memos_config',
        data: {
          apiUrl: apiUrl.value,
          token: token.value
        },
        _rev: item ? item._rev : undefined
      });
      showSettings.value = false;
      showToast('设置已保存且验证成功', 'success');
  } catch (e) {
      let msg = '连接失败';
      if (e.message) {
          if (e.message.includes('401')) msg = '认证失败：Token 无效';
          else if (e.message.includes('404')) msg = '连接失败：API 地址错误';
          else if (e.message.includes('Network Error') || e.message.includes('ECONNREFUSED')) msg = '连接失败：无法访问服务器';
          else msg = '连接失败: ' + e.message;
      }
      showToast(msg, 'error');
  } finally {
      settingsLoading.value = false;
  }
};

const appendMarkdown = (type) => {
    if (type === 'check') {
        content.value += '- [ ] ';
    } else if (type === 'code') {
        content.value += '\n```\n\n```\n';
    }
    if (textareaRef.value) textareaRef.value.focus();
}

const handlePaste = (e) => {
    const items = (e.clipboardData || e.originalEvent.clipboardData).items;
    for (const item of items) {
        if (item.kind === 'file') {
            const file = item.getAsFile();
            if (file && file.path) {
                // 如果文件对象有路径（例如从文件资源管理器复制），直接使用
                files.value.push(file.path);
            } else if (file) {
                // 如果是文件内容（例如截图）没有路径，则保存它
                const reader = new FileReader();
                reader.onload = (evt) => {
                    const base64 = evt.target.result;
                    // 如果有文件名则使用（截图通常有 "image.png"），否则生成
                    const filename = file.name || `paste_${Date.now()}.png`;
                    const filePath = window.services.saveTempFile(base64, filename);
                    files.value.push(filePath);
                };
                reader.readAsDataURL(file);
            }
        }
    }
}

const handlePost = async () => {
  // 首先检查配置
  if (!apiUrl.value || !token.value) {
      showToast('请先配置 API URL 和 Token', 'error');
      showSettings.value = true;
      return;
  }

  if (!content.value && files.value.length === 0) {
      showToast('内容不能为空', 'error');
      return;
  }
  
  loading.value = true;
  try {
    const resourceList = [];
    // 先上传文件
    for (const file of files.value) {
        const res = await window.services.uploadFile(apiUrl.value, token.value, file);
        // Memos v1 返回 { name: "attachments/xyz", ... }
        // 或者如果出错则抛出异常，在下面捕获
        if (res && res.name) {
            resourceList.push(res);
        } else if (res && res.id) {
            // 如果返回 id，则兼容旧版 API
            resourceList.push({ name: `resources/${res.id}`, filename: file.split(/[\\/]/).pop() });
        }
    }

    await window.services.postMemo(apiUrl.value, token.value, content.value, visibility.value, resourceList);
    showToast('发送成功', 'success');
    content.value = '';
    files.value = [];
    setTimeout(() => {
        window.utools.hideMainWindow();
    }, 1000);
  } catch (e) {
    let msg = '发送失败';
    if (e.message) {
        if (e.message.includes('401')) msg = '发送失败：Token 无效或过期';
        else if (e.message.includes('413')) msg = '发送失败：文件过大';
        else if (e.message.includes('Network Error')) msg = '发送失败：网络连接错误';
        else msg = '发送失败: ' + e.message;
    }
    showToast(msg, 'error');
  } finally {
    loading.value = false;
  }
};

const openImageDialog = () => {
    if (!window.utools) return;
    const paths = window.utools.showOpenDialog({ 
        filters: [{ name: 'All Files', extensions: ['*'] }], 
        properties: ['openFile', 'multiSelections'] 
    });
    if (paths) {
        files.value = [...files.value, ...paths];
    }
}

const showConfirmDialog = ref(false);

const clearData = () => {
    showConfirmDialog.value = true;
}

const confirmClearData = () => {
    if (window.utools) {
        window.utools.db.remove('memos_config');
    }
    apiUrl.value = '';
    token.value = '';
    showToast('数据已清空', 'success');
    showConfirmDialog.value = false;
    showSettings.value = false; // 同时关闭设置
    loadSettings(); // 重新加载
}
</script>

<template>
  <div class="container" :class="{ 'dark-mode': isDark }">
    <div class="header">
      <div class="logo">MEMOS</div>
      <div class="actions">
        <!-- 主题切换 -->
        <div class="icon-switch" @click="toggleTheme">
            <div class="switch-track" :class="{ 'active': isDark }">
                <div class="switch-handle">
                    <Sun v-if="!isDark" :size="12" color="#f59e0b" />
                    <Moon v-else :size="12" color="#fbbf24" />
                </div>
            </div>
        </div>

        <div class="icon-btn" @click="showSettings = true" title="设置">
          <Settings :size="20" />
        </div>
      </div>
    </div>

    <div class="main-editor">
      <div class="textarea-wrapper" :class="{ 'preview-full': showPreview }">
        <textarea 
            v-if="!showPreview"
            ref="textareaRef"
            v-model="content" 
            placeholder="有什么新鲜事？"
            class="editor-input"
            @paste="handlePaste"
            :style="{ width: showPreview ? '0' : inputWidth + '%' }"
        ></textarea>
        
        <!-- 预览切换 -->
        <div class="preview-toggle-btn" @click="showPreview = !showPreview" :title="showPreview ? '编辑' : '预览'">
            <Minimize2 v-if="showPreview" :size="16" />
            <Maximize2 v-else :size="16" />
        </div>

        <!-- 调整大小手柄 -->
        <div 
            v-if="!showPreview" 
            class="resizer" 
            @mousedown="startResize"
        ></div>

        <div class="markdown-preview" v-if="!showPreview" v-html="previewHtml" :style="{ width: (100 - inputWidth) + '%' }"></div>
        <div class="markdown-preview full" v-if="showPreview" v-html="previewHtml"></div>
      </div>
      
      <!-- 文件预览 -->
      <div v-if="files.length > 0" class="file-list">
          <div v-for="(file, index) in files" :key="index" class="file-item">
              <span class="file-name">{{ file.split('\\').pop().split('/').pop() }}</span>
              <X :size="14" class="remove-file" @click="removeFile(index)" />
          </div>
      </div>
    </div>

    <div class="footer">
      <div class="tools">
        <div class="tool-btn" @click="appendMarkdown('check')" title="Checklist">
            <CheckSquare :size="20" />
        </div>
        <div class="tool-btn" @click="appendMarkdown('code')" title="Code Block">
            <Code :size="20" />
        </div>
        <div class="tool-btn" @click="openImageDialog" title="Upload File">
            <FileUp :size="20" />
        </div>
      </div>
      
      <div class="submit-area">
        <div class="select-wrapper">
            <div class="custom-select" @click="showVisibilityMenu = !showVisibilityMenu">
                <span class="select-value">
                    <Lock :size="14" v-if="visibility === 'PRIVATE'" />
                    <Users :size="14" v-else-if="visibility === 'PROTECTED'" />
                    <Globe :size="14" v-else />
                    <span>{{ visibility === 'PRIVATE' ? '私有' : (visibility === 'PROTECTED' ? '工作区' : '公开') }}</span>
                </span>
                <ChevronDown :size="14" class="select-arrow" :class="{ 'open': showVisibilityMenu }" />
            </div>
            
            <div class="select-dropdown" v-if="showVisibilityMenu">
                <div class="select-option" :class="{ 'selected': visibility === 'PRIVATE' }" @click="visibility = 'PRIVATE'; showVisibilityMenu = false">
                    <div class="option-content">
                        <Lock :size="14" />
                        <span>私有</span>
                    </div>
                    <Check :size="14" v-if="visibility === 'PRIVATE'" />
                </div>
                <div class="select-option" :class="{ 'selected': visibility === 'PROTECTED' }" @click="visibility = 'PROTECTED'; showVisibilityMenu = false">
                    <div class="option-content">
                        <Users :size="14" />
                        <span>工作区</span>
                    </div>
                    <Check :size="14" v-if="visibility === 'PROTECTED'" />
                </div>
                <div class="select-option" :class="{ 'selected': visibility === 'PUBLIC' }" @click="visibility = 'PUBLIC'; showVisibilityMenu = false">
                    <div class="option-content">
                        <Globe :size="14" />
                        <span>公开</span>
                    </div>
                    <Check :size="14" v-if="visibility === 'PUBLIC'" />
                </div>
            </div>
        </div>
        
        <button class="send-btn" @click="handlePost" :disabled="loading">
          <PenLine :size="16" v-if="!loading" style="margin-right: 4px;" />
          <span v-if="!loading">发送</span>
          <span v-else>...</span>
        </button>
      </div>
    </div>

    <!-- Toast 通知 -->
    <div class="toast-container" v-if="toast.show">
        <div class="toast" :class="toast.type">
            {{ toast.message }}
        </div>
    </div>

    <!-- 设置弹窗 -->
    <div v-if="showSettings" class="modal-overlay">
      <div class="modal">
        <h3>设置</h3>
        <div class="form-group">
          <label>API URL</label>
          <input v-model="apiUrl" placeholder="https://memos.example.com" />
          <small>不包含 /api/v1 (例如 https://memos.site)</small>
        </div>
        <div class="form-group">
          <label>Token</label>
          <div class="input-with-icon">
            <input 
                v-model="token" 
                :type="showToken ? 'text' : 'password'" 
                placeholder="Access Token" 
            />
            <div class="icon-suffix" @click="showToken = !showToken">
                <EyeOff v-if="showToken" :size="16" />
                <Eye v-else :size="16" />
            </div>
          </div>
        </div>
        <div class="modal-actions" style="justify-content: space-between;">
          <div style="display: flex; gap: 12px;">
            <button @click="clearData" class="text-btn danger">
                <Trash2 :size="14" />
                清空数据
            </button>
            <button @click="testConnection" class="text-btn" title="测试连接">
                <CheckSquare :size="14" />
                测试连接
            </button>
          </div>
          <div style="display: flex; gap: 12px;">
            <button @click="showSettings = false" class="cancel-btn">取消</button>
            <button @click="saveSettings" class="save-btn" :disabled="settingsLoading">
                <span v-if="!settingsLoading">保存</span>
                <span v-else>验证中...</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 确认弹窗 -->
    <div v-if="showConfirmDialog" class="modal-overlay" style="z-index: 110;">
        <div class="modal confirm-modal">
            <div class="confirm-icon">
                <Trash2 :size="32" />
            </div>
            <h3>清空数据</h3>
            <p>确定要清空所有配置数据吗？<br/>此操作不可恢复。</p>
            <div class="modal-actions">
                <button @click="showConfirmDialog = false" class="cancel-btn">取消</button>
                <button @click="confirmClearData" class="save-btn danger">确认清空</button>
            </div>
        </div>
    </div>
  </div>
</template>

<style scoped>
/* 重置与基础样式 */
* {
  box-sizing: border-box;
}

.container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: #ffffff;
  color: #333;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  transition: background-color 0.3s, color 0.3s;
  position: relative;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
}

.logo {
  font-size: 20px;
  font-weight: 800;
  color: #374151;
  letter-spacing: 0.5px;
}

.actions {
  display: flex;
  gap: 16px;
  align-items: center;
}

/* 切换开关 */
.icon-switch {
    cursor: pointer;
}

.switch-track {
    width: 36px;
    height: 20px;
    background-color: #e5e7eb;
    border-radius: 20px;
    position: relative;
    transition: background-color 0.3s;
    display: flex;
    align-items: center;
    padding: 2px;
}

.switch-track.active {
    background-color: #4b5563;
}

.switch-handle {
    width: 16px;
    height: 16px;
    background-color: white;
    border-radius: 50%;
    position: absolute;
    left: 2px;
    transition: transform 0.3s;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 1px 2px rgba(0,0,0,0.1);
}

.switch-track.active .switch-handle {
    transform: translateX(16px);
}

.icon-btn {
  cursor: pointer;
  color: #9ca3af;
  padding: 4px;
  border-radius: 50%;
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  transition: all 0.2s;
}

.icon-btn:hover {
  color: #4b5563;
  border-color: #d1d5db;
}

.main-editor {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 0 20px 20px 20px;
  overflow-y: auto;
}

/* 分割线样式 */
.textarea-wrapper::after {
    display: none;
}

.resizer {
    width: 6px;
    background: transparent;
    cursor: col-resize;
    position: relative;
    z-index: 10;
    margin: 0 -3px; /* 居中 */
    transition: background-color 0.2s;
    flex-shrink: 0;
}

.resizer::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    background-color: #e5e7eb;
    transform: translateX(-50%);
}

.resizer:hover::after, .resizer:active::after {
    background-color: #3b82f6;
    width: 2px;
}

.container.dark-mode .resizer::after {
    background-color: #374151;
}

.container.dark-mode .resizer:hover::after {
    background-color: #60a5fa;
}

.textarea-wrapper {
    flex: 1;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    padding: 0;
    display: flex;
    flex-direction: row; /* 默认分屏视图 */
    background: #fff;
    transition: all 0.2s;
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    position: relative; /* 用于预览切换按钮定位 */
}

.preview-toggle-btn {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 20;
    cursor: pointer;
    color: #9ca3af;
    background: rgba(255, 255, 255, 0.8);
    padding: 6px;
    border-radius: 6px;
    border: 1px solid transparent;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
}

.preview-toggle-btn:hover {
    color: #4b5563;
    background: #fff;
    border-color: #e5e7eb;
    box-shadow: 0 1px 2px rgba(0,0,0,0.05);
}

.container.dark-mode .preview-toggle-btn {
    background: rgba(31, 41, 55, 0.6);
    color: #9ca3af;
}

.container.dark-mode .preview-toggle-btn:hover {
    background: #374151;
    color: #f3f4f6;
    border-color: #4b5563;
}

.textarea-wrapper:focus-within {
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1), 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    border-color: #3b82f6;
}

.textarea-wrapper.preview-full {
    flex-direction: column;
    background-color: #fafafa;
}

.container.dark-mode .textarea-wrapper.preview-full {
    background-color: #1f2937;
}

.editor-input {
  flex: none; /* 不要增长 */
  border: none;
  resize: none;
  outline: none;
  font-size: 15px;
  line-height: 1.6;
  color: #1f2937;
  min-height: 150px;
  padding: 16px;
  overflow-y: auto;
  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
}

.markdown-preview {
    flex: none; /* 由内联样式控制 */
    overflow-y: auto;
    font-size: 15px;
    line-height: 1.6;
    color: #374151;
    padding: 16px;
    background-color: #fafafa; /* 区分背景 */
    min-height: 150px;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    border-left: 1px solid #f3f4f6; /* 微妙的分割线 */
}

.markdown-preview.full {
    width: 100%;
    flex: 1;
    background-color: #fafafa;
    border-left: none;
}

.editor-input::placeholder {
  color: #9ca3af;
  font-style: italic;
}

.file-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
}

.file-item {
    background: #eff6ff;
    color: #1d4ed8;
    padding: 4px 10px;
    border-radius: 4px;
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 6px;
    border: 1px solid #dbeafe;
}

.remove-file {
    cursor: pointer;
    opacity: 0.7;
}
.remove-file:hover {
    opacity: 1;
}

.footer {
    padding: 12px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #fff;
}

.tools {
  display: flex;
  gap: 12px;
  color: #6b7280;
}

.tool-btn {
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  border-radius: 6px;
}

.tool-btn:hover, .tool-btn.active {
  color: #2563eb;
  background-color: #eff6ff;
}

.submit-area {
  display: flex;
  align-items: center;
  gap: 12px;
}

.select-wrapper {
    position: relative;
    user-select: none;
}

.custom-select {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 13px;
    color: #6b7280;
    transition: all 0.2s;
}

.custom-select:hover {
    background-color: #f3f4f6;
    color: #374151;
}

.select-value {
    display: flex;
    align-items: center;
    gap: 6px;
}

.select-arrow {
    transition: transform 0.2s;
    opacity: 0.7;
}

.select-arrow.open {
    transform: rotate(180deg);
}

.select-dropdown {
    position: absolute;
    bottom: 100%;
    right: 0; /* 需要时右对齐以避免溢出，或者左对齐 */
    left: 0;
    margin-bottom: 8px;
    background: #fff;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    padding: 4px;
    min-width: 140px;
    z-index: 50;
    border: 1px solid #e5e7eb;
    animation: slideUp 0.2s ease-out;
}

@keyframes slideUp {
    from {
        opacity: 0;
        transform: translateY(10px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.select-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px;
    font-size: 13px;
    color: #374151;
    cursor: pointer;
    border-radius: 6px;
    transition: background 0.1s;
}

.select-option:hover {
    background-color: #f3f4f6;
}

.select-option.selected {
    color: #2563eb;
    background-color: #eff6ff;
}

.option-content {
    display: flex;
    align-items: center;
    gap: 8px;
}

/* 深色模式覆盖 */
.container.dark-mode .custom-select {
    color: #9ca3af;
}

.container.dark-mode .custom-select:hover {
    color: #e5e7eb;
    background-color: #374151;
}

.container.dark-mode .select-dropdown {
    background: #1f2937;
    border-color: #374151;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
}

.container.dark-mode .select-option {
    color: #d1d5db;
}

.container.dark-mode .select-option:hover {
    background-color: #374151;
}

.container.dark-mode .select-option.selected {
    color: #60a5fa;
    background-color: rgba(37, 99, 235, 0.2);
}

.send-btn {
  background: #2563eb;
  border: 1px solid #2563eb;
  color: #fff;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(0,0,0,0.1);
}

.send-btn:hover {
  background: #1d4ed8;
  border-color: #1d4ed8;
  box-shadow: 0 2px 4px rgba(0,0,0,0.15);
}

.send-btn:disabled {
    opacity: 0.7;
    cursor: not-allowed;
    background: #60a5fa;
    border-color: #60a5fa;
}

/* Toast */
.toast-container {
    position: absolute;
    top: 60px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 200;
    pointer-events: none;
}

.toast {
    background: #333;
    color: #fff;
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 14px;
    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
    opacity: 0.9;
}

.toast.success {
    background: #10b981;
}

.toast.error {
    background: #ef4444;
}

/* Modal */
.modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
}

.modal {
  background: #fff;
  padding: 24px;
  border-radius: 12px;
  width: 90%;
  max-width: 550px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
}

.modal h3 {
  margin-top: 0;
  margin-bottom: 20px;
  font-size: 18px;
  color: #111827;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #374151;
}

.form-group input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s;
}

.form-group input:focus {
  border-color: #3b82f6;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.1);
}

.input-with-icon {
    position: relative;
    display: flex;
    align-items: center;
}

.input-with-icon input {
    padding-right: 36px;
}

.icon-suffix {
    position: absolute;
    right: 10px;
    color: #9ca3af;
    cursor: pointer;
    display: flex;
    align-items: center;
}

.icon-suffix:hover {
    color: #6b7280;
}

.form-group small {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #9ca3af;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  align-items: center;
}

.text-btn {
    background: transparent;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    padding: 6px 10px;
    border-radius: 6px;
    transition: background 0.2s;
    white-space: nowrap; /* 防止换行 */
    flex-shrink: 0;
}

.text-btn.danger {
    color: #ef4444;
}

.text-btn.danger:hover {
    background: #fef2f2;
}

.cancel-btn {
  background: transparent;
  border: 1px solid #d1d5db;
  color: #4b5563;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap; /* 防止换行 */
  flex-shrink: 0;
}

.cancel-btn:hover {
    background: #f3f4f6;
}

.save-btn {
  background: #2563eb;
  border: 1px solid #2563eb;
  color: #fff;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
  white-space: nowrap; /* 防止换行 */
  flex-shrink: 0;
}

.save-btn:hover {
  background: #1d4ed8;
}

.save-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    background: #93c5fd;
    border-color: #93c5fd;
}

/* 深色模式样式 */
.container.dark-mode {
    background-color: #1f2937;
    color: #e5e7eb;
}

.container.dark-mode .header {
    border-bottom-color: #374151;
}

.container.dark-mode .logo {
    color: #f3f4f6;
}

.container.dark-mode .icon-btn {
    color: #9ca3af;
    border-color: #4b5563;
}

.container.dark-mode .icon-btn:hover {
    color: #f3f4f6;
    background: #374151;
}

.container.dark-mode .textarea-wrapper {
    border-color: #374151;
    background: #111827;
}

.container.dark-mode .editor-input {
    color: #e5e7eb;
    background: transparent;
}

.container.dark-mode .markdown-preview {
    background-color: #1f2937; /* 与输入框 #111827 区分 */
    color: #e5e7eb;
    border-left-color: #374151;
}

.container.dark-mode .markdown-preview.full {
    background-color: #1f2937;
}

.container.dark-mode .footer {
    background: #1f2937;
    border-top-color: #374151;
}

.container.dark-mode .send-btn {
    background: #374151;
    border-color: #4b5563;
    color: #e5e7eb;
}

.container.dark-mode .send-btn:hover {
    background: #4b5563;
}

.container.dark-mode .tools .tool-btn {
    color: #9ca3af;
}

.container.dark-mode .tools .tool-btn:hover,
.container.dark-mode .tools .tool-btn.active {
    color: #60a5fa;
    background-color: #374151;
}

/* 深色模式模态框 */
.container.dark-mode .modal {
    background: #1f2937;
    color: #f3f4f6;
    border: 1px solid #374151;
}
.container.dark-mode .modal h3 {
    color: #f3f4f6;
}
.container.dark-mode .form-group label {
    color: #d1d5db;
}
.container.dark-mode .form-group input {
    background: #111827;
    border-color: #4b5563;
    color: #f3f4f6;
}
.container.dark-mode .text-btn.danger:hover {
    background: #450a0a;
}

.confirm-modal {
    max-width: 320px;
    text-align: center;
    padding: 32px 24px;
}

.confirm-modal h3 {
    margin-top: 16px;
    margin-bottom: 8px;
    font-size: 18px;
}

.confirm-modal p {
    color: #6b7280;
    font-size: 14px;
    margin-bottom: 24px;
    line-height: 1.5;
}

.confirm-icon {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background-color: #fee2e2;
    color: #ef4444;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto;
}

.container.dark-mode .confirm-icon {
    background-color: #450a0a;
    color: #f87171;
}

.save-btn.danger {
    background: #ef4444;
    border-color: #ef4444;
}

.save-btn.danger:hover {
    background: #dc2626;
}

.container.dark-mode .confirm-modal p {
    color: #9ca3af;
}

/* Markdown 预览 */

.markdown-preview h1, .markdown-preview h2, .markdown-preview h3, .markdown-preview h4 {
    margin-top: 1em;
    margin-bottom: 0.5em;
    font-weight: 600;
    line-height: 1.3;
}

.markdown-preview p {
    margin-bottom: 1em;
}

.markdown-preview ul, .markdown-preview ol {
    padding-left: 1.5em;
    margin-bottom: 1em;
}

.markdown-preview li {
    margin-bottom: 0.2em;
}

.markdown-preview code {
    background-color: #f3f4f6;
    padding: 2px 4px;
    border-radius: 4px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    font-size: 0.9em;
    color: #ef4444;
}

.markdown-preview pre {
    background-color: #f3f4f6;
    padding: 12px;
    border-radius: 6px;
    overflow-x: auto;
    margin-bottom: 1em;
}

.markdown-preview pre code {
    background-color: transparent;
    padding: 0;
    color: inherit;
    font-size: 0.9em;
}

.markdown-preview blockquote {
    border-left: 4px solid #e5e7eb;
    padding-left: 12px;
    color: #6b7280;
    margin: 0 0 1em 0;
}

.markdown-preview a {
    color: #2563eb;
    text-decoration: none;
}

.markdown-preview a:hover {
    text-decoration: underline;
}

.markdown-preview img {
    max-width: 100%;
    border-radius: 6px;
    margin: 0.5em 0;
}

.markdown-preview hr {
    border: none;
    border-top: 1px solid #e5e7eb;
    margin: 1.5em 0;
}

/* Markdown 深色模式 */

.container.dark-mode .markdown-preview code {
    background-color: #374151;
    color: #fca5a5;
}

.container.dark-mode .markdown-preview pre {
    background-color: #111827; /* 比容器更深 */
    border: 1px solid #374151;
}

.container.dark-mode .markdown-preview blockquote {
    border-left-color: #4b5563;
    color: #9ca3af;
}

.container.dark-mode .markdown-preview a {
    color: #60a5fa;
}

.container.dark-mode .markdown-preview hr {
    border-top-color: #374151;
}
</style>
