/**
 * UI管理器 - 统一管理前端UI状态和交互
 * 基于新插件架构的UI实现
 */

import * as THREE from 'three';

/**
 * UI管理器类
 */
export class UIManager {
  constructor(pluginManager = null) {
    this.pluginManager = pluginManager; // 保留插件管理器引用，但不强制依赖
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.currentStructure = null;
    this.statusMessages = new Map();
    this.loadingElement = null;
  }

  /**
   * 初始化UI管理器
   */
  async initialize() {
    console.log('🎨 初始化UI管理器...');

    await this.initializeThreeJS();
    this.initializeUIElements();
    this.bindUIEvents();

    console.log('✅ UI管理器初始化完成');
    // 暂时注释掉系统信息更新，避免初始化冲突
    // this.updateSystemInfo();
  }

  /**
   * 初始化Three.js渲染环境
   */
  async initializeThreeJS() {
    const container = document.getElementById('visualizationContainer');
    if (!container) {
      throw new Error('找不到可视化容器元素');
    }

    // 创建场景
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf0f0f0);

    // 创建相机 - 使用工作版本的设置
    const aspect = container.clientWidth / container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 1000000);
    this.camera.position.set(10000, 15000, 10000);

    // 创建渲染器
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 添加光照
    this.setupLighting();

    // 添加坐标轴辅助 - 使用更大的尺寸
    const axesHelper = new THREE.AxesHelper(50000);
    axesHelper.material.linewidth = 2;
    this.scene.add(axesHelper);

    // 添加网格辅助 - 使用更大的尺寸
    const gridHelper = new THREE.GridHelper(200000, 50, 0x888888, 0xcccccc);
    this.scene.add(gridHelper);

    // 添加地面平面
    const planeGeometry = new THREE.PlaneGeometry(200000, 200000);
    const planeMaterial = new THREE.MeshStandardMaterial({
      color: 0xe0e0e0,
      roughness: 0.8,
      metalness: 0.2,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide
    });
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -1000;
    plane.receiveShadow = true;
    this.scene.add(plane);

    // 添加控制器
    this.setupControls();

    // 设置渲染循环
    this.animate();

    // 处理窗口大小变化
    window.addEventListener('resize', () => this.handleResize());
  }

  /**
   * 设置光照 - 使用工作版本的增强光照
   */
  setupLighting() {
    // 环境光
    const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
    this.scene.add(ambientLight);

    // 主方向光
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
    directionalLight.position.set(100000, 200000, 100000);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 500000;
    directionalLight.shadow.camera.left = -200000;
    directionalLight.shadow.camera.right = 200000;
    directionalLight.shadow.camera.top = 200000;
    directionalLight.shadow.camera.bottom = -200000;
    this.scene.add(directionalLight);

    // 补充光
    const sideLight = new THREE.DirectionalLight(0xddeeff, 0.5);
    sideLight.position.set(-100000, 100000, -100000);
    this.scene.add(sideLight);

    // 顶部光
    const topLight = new THREE.DirectionalLight(0xffffff, 0.3);
    topLight.position.set(0, 300000, 0);
    this.scene.add(topLight);
  }

  /**
 * 设置控制器
   */
  async setupControls() {
    try {
      // 动态导入OrbitControls
      const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
      
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
      this.controls.screenSpacePanning = false;
      this.controls.minDistance = 100;
      this.controls.maxDistance = 50000;
      this.controls.maxPolarAngle = Math.PI / 2;
      
      console.log('✅ OrbitControls 初始化成功');
    } catch (error) {
      console.error('❌ OrbitControls 初始化失败:', error);
      // 创建一个简单的控制器替代
      this.setupSimpleControls();
    }
  }

  /**
   * 设置简单控制器（备用方案）
   */
  setupSimpleControls() {
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };

    this.renderer.domElement.addEventListener('mousedown', () => {
      isDragging = true;
    });

    this.renderer.domElement.addEventListener('mousemove', (e) => {
      if (isDragging) {
        const deltaMove = {
          x: e.offsetX - previousMousePosition.x,
          y: e.offsetY - previousMousePosition.y
        };

        const deltaRotationQuaternion = new THREE.Quaternion()
          .setFromEuler(new THREE.Euler(
            deltaMove.y * 0.01,
            deltaMove.x * 0.01,
            0,
            'XYZ'
          ));

        this.camera.quaternion.multiplyQuaternions(deltaRotationQuaternion, this.camera.quaternion);
      }

      previousMousePosition = { x: e.offsetX, y: e.offsetY };
    });

    this.renderer.domElement.addEventListener('mouseup', () => {
      isDragging = false;
    });

    // 鼠标滚轮缩放
    this.renderer.domElement.addEventListener('wheel', (e) => {
      const scale = e.deltaY > 0 ? 1.1 : 0.9;
      this.camera.position.multiplyScalar(scale);
    });

    console.log('✅ 简单控制器初始化成功');
  }

  /**
   * 初始化UI元素
   */
  initializeUIElements() {
    // 创建加载指示器
    this.createLoadingIndicator();

    // 创建消息容器
    this.createMessageContainer();

    // 初始化控件状态
    this.updateParameterControls('truss');

    console.log('✅ UI元素初始化完成');
  }

  /**
   * 创建加载指示器
   */
  createLoadingIndicator() {
    this.loadingElement = document.createElement('div');
    this.loadingElement.id = 'loadingIndicator';
    this.loadingElement.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 20px 30px;
      border-radius: 8px;
      z-index: 10000;
      font-size: 16px;
      display: none;
      align-items: center;
      gap: 10px;
    `;

    const spinner = document.createElement('div');
    spinner.style.cssText = `
      width: 20px;
      height: 20px;
      border: 2px solid #ffffff40;
      border-top: 2px solid #ffffff;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    `;

    // 添加CSS动画
    const style = document.createElement('style');
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);

    this.loadingElement.appendChild(spinner);
    this.loadingElement.appendChild(document.createElement('span'));
    document.body.appendChild(this.loadingElement);
  }

  /**
   * 创建消息容器
   */
  createMessageContainer() {
    const messageContainer = document.createElement('div');
    messageContainer.id = 'messageContainer';
    messageContainer.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 10000;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    `;
    document.body.appendChild(messageContainer);
  }

  /**
   * 绑定UI事件
   */
  bindUIEvents() {
    // 参数变化事件
    this.bindParameterEvents();

    // 杆件配置事件
    this.bindMemberConfigEvents();

    console.log('✅ UI事件绑定完成');
  }

  /**
   * 绑定参数事件
   */
  bindParameterEvents() {
    // 桁架参数
    const trussParams = ['editSpan', 'editHeight1', 'editHeight2', 'editNumPanels', 'editTrussType'];
    trussParams.forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('change', () => this.onParameterChange('truss'));
        element.addEventListener('input', () => this.onParameterChange('truss'));
      }
    });

    // 墙体参数
    const wallParams = ['editWallWidth', 'editWallHeight', 'editStudSpacing', 'editOpeningStudSpacing'];
    wallParams.forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('change', () => this.onParameterChange('wall'));
        element.addEventListener('input', () => this.onParameterChange('wall'));
      }
    });

    // 开孔JSON
    const openingsJson = document.getElementById('editOpeningsJson');
    if (openingsJson) {
      openingsJson.addEventListener('change', () => this.onParameterChange('wall'));
    }
  }

  /**
   * 绑定杆件配置事件
   */
  bindMemberConfigEvents() {
    // 这里可以添加杆件配置相关的事件绑定
    console.log('杆件配置事件绑定完成');
  }

  /**
   * 参数变化处理
   */
  onParameterChange(structureType) {
    // 实时预览或验证
    this.validateParameters(structureType);
  }

  /**
   * 验证参数
   */
  async validateParameters(structureType) {
    try {
      const params = this.getCurrentParameters(structureType);

      if (structureType === 'truss') {
        const trussLayout = this.pluginManager.getPlugin('TrussLayout');
        const validation = await trussLayout.validateTrussParams(params.type || 'warren', params);
        this.updateParameterValidation(validation);
      } else if (structureType === 'wall') {
        const wallLayout = this.pluginManager.getPlugin('WallLayout');
        const validation = await wallLayout.validateWallParams(params);
        this.updateParameterValidation(validation);
      }

    } catch (error) {
      console.error('参数验证失败:', error);
    }
  }

  /**
   * 更新参数验证状态
   */
  updateParameterValidation(validation) {
    // 可以在这里更新UI显示验证结果
    if (!validation.valid && validation.errors.length > 0) {
      this.showWarning(validation.errors[0]);
    }
  }

  /**
   * 获取当前参数
   */
  getCurrentParameters(structureType) {
    if (structureType === 'truss') {
      return {
        type: document.getElementById('editTrussType')?.value || 'warren',
        span: parseFloat(document.getElementById('editSpan')?.value) || 7000,
        height1: parseFloat(document.getElementById('editHeight1')?.value) || 1000,
        height2: parseFloat(document.getElementById('editHeight2')?.value) || 1000,
        numPanels: parseInt(document.getElementById('editNumPanels')?.value) || 12
      };
    } else if (structureType === 'wall') {
      const openingsJson = document.getElementById('editOpeningsJson')?.value;
      let openings = [];
      try {
        openings = openingsJson ? JSON.parse(openingsJson) : [];
      } catch (error) {
        console.warn('开孔JSON解析失败:', error);
      }

      return {
        width: parseFloat(document.getElementById('editWallWidth')?.value) || 6000,
        height: parseFloat(document.getElementById('editWallHeight')?.value) || 3000,
        studSpacing: parseFloat(document.getElementById('editStudSpacing')?.value) || 406,
        openingStudSpacing: parseFloat(document.getElementById('editOpeningStudSpacing')?.value) || 203,
        openings
      };
    }
    return {};
  }

  /**
   * 更新结构类型UI
   */
  updateStructureTypeUI(structureType) {
    // 显示/隐藏相应的参数组
    const trussParamsGroup = document.getElementById('editTrussParamsGroup');
    const wallParamsGroup = document.getElementById('editWallParamsGroup');

    if (structureType === 'truss') {
      trussParamsGroup.style.display = 'block';
      wallParamsGroup.style.display = 'none';
    } else if (structureType === 'wall') {
      trussParamsGroup.style.display = 'none';
      wallParamsGroup.style.display = 'block';
    }

    // 更新参数控件
    this.updateParameterControls(structureType);
  }

  /**
   * 更新参数控件
   */
  updateParameterControls(structureType) {
    // 这里可以根据结构类型更新参数控件的值和约束
    console.log(`更新${structureType}参数控件`);
  }

  /**
   * 更新可视化
   */
  updateVisualization(layout) {
    console.log('🎨 开始更新可视化...');

    if (!layout) {
      console.error('❌ 布局数据为空');
      return;
    }

    console.log('📊 布局数据:', {
      nodeCount: layout.nodes?.length || 0,
      memberCount: layout.members?.length || 0,
      hasScene: !!this.scene,
      hasCamera: !!this.camera
    });

    this.clearVisualization();
    this.currentStructure = layout;

    let meshesAdded = 0;
    let markersAdded = 0;

    // 创建杆件几何体
    if (layout.members) {
      layout.members.forEach((member, index) => {
        const mesh = this.createMemberMesh(member);
        if (mesh) {
          this.scene.add(mesh);
          meshesAdded++;
        } else {
          console.warn(`⚠️ 无法创建杆件网格: ${member.id} (索引: ${index})`);
        }
      });
    }

    // 创建节点标记
    if (layout.nodes) {
      layout.nodes.forEach((node, index) => {
        const marker = this.createNodeMarker(node);
        if (marker) {
          this.scene.add(marker);
          markersAdded++;
        } else {
          console.warn(`⚠️ 无法创建节点标记: ${node.id} (索引: ${index})`);
        }
      });
    }

    console.log(`📈 添加了 ${meshesAdded} 个杆件网格和 ${markersAdded} 个节点标记`);

    // 调整相机视角
    if (layout.nodes && layout.nodes.length > 0) {
      this.fitCameraToStructure(layout);
      console.log('📷 相机视角已调整');
    } else {
      console.warn('⚠️ 没有节点数据，跳过相机调整');
    }

    console.log(`✅ 可视化更新完成，节点: ${layout.nodes.length}, 杆件: ${layout.members.length}`);

    // 强制渲染一帧
    if (this.renderer && this.scene && this.camera) {
      console.log('🔍 渲染前检查:', {
        sceneChildren: this.scene.children.length,
        cameraPosition: this.camera.position,
        rendererSize: `${this.renderer.domElement.width}x${this.renderer.domElement.height}`
      });

      this.renderer.render(this.scene, this.camera);
      console.log('🖼️ 强制渲染一帧完成');

      // 检查渲染结果
      setTimeout(() => {
        console.log('🔍 渲染后检查:', {
          sceneChildren: this.scene.children.length,
          meshesVisible: this.scene.children.filter(child => child.userData.memberId || child.userData.nodeId).length
        });
      }, 100);

    } else {
      console.error('❌ 渲染器状态不完整:', {
        hasRenderer: !!this.renderer,
        hasScene: !!this.scene,
        hasCamera: !!this.camera
      });
    }
  }

  /**
   * 创建杆件网格
   */
  createMemberMesh(member) {
    try {
      // 获取节点位置
      const startNode = this.currentStructure.nodes.find(n => n.id === member.startNodeId);
      const endNode = this.currentStructure.nodes.find(n => n.id === member.endNodeId);

      if (!startNode || !endNode) {
        console.warn(`找不到杆件 ${member.id} 的节点`);
        return null;
      }

      // 创建杆件几何体 - 使用更大的尺寸以便可见
      const length = startNode.position.distanceTo(endNode.position);
      const radius = Math.max(100, length * 0.05); // 动态半径，最小100
      const geometry = new THREE.CylinderGeometry(radius, radius, length, 16);
      geometry.rotateX(Math.PI / 2);

      // 根据杆件类型设置颜色
      const color = this.getMemberColor(member.type);
      const material = new THREE.MeshPhongMaterial({
        color,
        wireframe: false // 确保不是线框模式
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // 设置位置和方向
      const center = new THREE.Vector3().addVectors(startNode.position, endNode.position).multiplyScalar(0.5);
      mesh.position.copy(center);

      const direction = new THREE.Vector3().subVectors(endNode.position, startNode.position).normalize();
      mesh.lookAt(endNode.position);

      // 添加用户数据
      mesh.userData = {
        memberType: member.type,
        memberId: member.id,
        length: length
      };

      // 调试：输出杆件创建信息
      if (member.id === 'bottom_chord_0' || member.id === 'top_chord_0') {
        console.log(`🔧 创建杆件 ${member.id}:`, {
          start: startNode.position,
          end: endNode.position,
          center: center,
          length: length,
          color: color.toString(16)
        });
      }

      return mesh;

    } catch (error) {
      console.error(`创建杆件网格失败: ${member.id}`, error);
      return null;
    }
  }

  /**
   * 创建节点标记
   */
  createNodeMarker(node) {
    const geometry = new THREE.SphereGeometry(50, 16, 12);
    const material = new THREE.MeshPhongMaterial({ color: 0xff4444 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(node.position);
    mesh.userData = { nodeId: node.id, nodeType: node.type };

    return mesh;
  }

  /**
   * 获取杆件颜色
   */
  getMemberColor(memberType) {
    const colorMap = {
      'TOP_CHORD': 0x4444ff,
      'BOTTOM_CHORD': 0x44ff44,
      'WEB_DIAGONAL': 0xff4444,
      'VERTICAL_POST': 0xffaa44,
      'BOTTOM_TRACK': 0x4444ff,
      'TOP_TRACK': 0x44ff44,
      'FIELD_STUD': 0xff4444,
      'JAMB_STUD': 0xffaa44,
      'HEADER': 0xff8800,
      'SILL': 0x8800ff
    };

    return colorMap[memberType] || 0x888888;
  }

  /**
   * 调整相机视角 - 使用工作版本的简化方法
   */
  fitCameraToStructure(layout) {
    if (!layout || layout.nodes.length === 0) return;

    console.log('📷 开始调整相机视角...');

    // 计算结构的包围盒
    const box = new THREE.Box3();
    layout.nodes.forEach(node => {
      box.expandByPoint(node.position);
    });

    // 计算中心和大小
    const center = new THREE.Vector3();
    box.getCenter(center);
    const size = new THREE.Vector3();
    box.getSize(size);

    console.log('📐 结构包围盒详情:', {
      center: { x: center.x.toFixed(1), y: center.y.toFixed(1), z: center.z.toFixed(1) },
      size: { x: size.x.toFixed(1), y: size.y.toFixed(1), z: size.z.toFixed(1) }
    });

    // 使用工作版本的相机定位方法
    const span = Math.max(size.x, size.z);
    const height = size.y;

    // 根据结构类型设置相机位置
    const cameraX = center.x + span * 0.7;
    const cameraY = center.y + height * 1.5;
    const cameraZ = center.z + span * 1.5;

    console.log('📷 相机位置计算:', {
      span: span.toFixed(1),
      height: height.toFixed(1),
      cameraX: cameraX.toFixed(1),
      cameraY: cameraY.toFixed(1),
      cameraZ: cameraZ.toFixed(1)
    });

    // 直接设置相机和控制器
    this.camera.position.set(cameraX, cameraY, cameraZ);

    if (this.controls) {
      this.controls.target.set(center.x, center.y, center.z);
      this.controls.update();
    }

    // 设置相机朝向
    this.camera.lookAt(center);
    this.camera.updateProjectionMatrix();

    console.log('📷 相机位置已设置:', {
      position: this.camera.position,
      target: this.controls ? this.controls.target : center,
      distance: this.camera.position.distanceTo(center)
    });
  }

  /**
   * 清除可视化
   */
  clearVisualization() {
    // 移除所有杆件和节点（保留辅助对象）
    const objectsToRemove = [];
    this.scene.traverse((child) => {
      if (child.userData.memberId || child.userData.nodeId) {
        objectsToRemove.push(child);
      }
    });

    objectsToRemove.forEach(obj => {
      this.scene.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });

    this.currentStructure = null;
  }

  /**
   * 显示加载状态
   */
  showLoading(message = '加载中...') {
    if (this.loadingElement) {
      this.loadingElement.style.display = 'flex';
      this.loadingElement.querySelector('span').textContent = message;
    }
  }

  /**
   * 隐藏加载状态
   */
  hideLoading() {
    if (this.loadingElement) {
      this.loadingElement.style.display = 'none';
    }
  }

  /**
   * 显示消息
   */
  showMessage(text, type = 'info', duration = 5000) {
    const messageContainer = document.getElementById('messageContainer');
    if (!messageContainer) return;

    const messageElement = document.createElement('div');
    messageElement.style.cssText = `
      background: ${this.getMessageColor(type)};
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      font-size: 14px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      animation: slideIn 0.3s ease-out;
      pointer-events: auto;
      cursor: pointer;
    `;

    messageElement.textContent = text;
    messageElement.onclick = () => this.removeMessage(messageElement);

    messageContainer.appendChild(messageElement);

    // 自动移除
    if (duration > 0) {
      setTimeout(() => this.removeMessage(messageElement), duration);
    }

    // 添加CSS动画
    if (!document.getElementById('messageStyles')) {
      const style = document.createElement('style');
      style.id = 'messageStyles';
      style.textContent = `
        @keyframes slideIn {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `;
      document.head.appendChild(style);
    }
  }

  /**
   * 移除消息
   */
  removeMessage(messageElement) {
    if (messageElement && messageElement.parentNode) {
      messageElement.style.animation = 'slideIn 0.3s ease-out reverse';
      setTimeout(() => {
        if (messageElement.parentNode) {
          messageElement.parentNode.removeChild(messageElement);
        }
      }, 300);
    }
  }

  /**
   * 获取消息颜色
   */
  getMessageColor(type) {
    const colors = {
      'success': '#4CAF50',
      'error': '#f44336',
      'warning': '#ff9800',
      'info': '#2196F3'
    };
    return colors[type] || colors.info;
  }

  /**
   * 显示成功消息
   */
  showSuccess(message) {
    this.showMessage(message, 'success');
  }

  /**
   * 显示错误消息
   */
  showError(message) {
    this.showMessage(message, 'error', 10000); // 错误消息显示更长时间
  }

  /**
   * 显示警告消息
   */
  showWarning(message) {
    this.showMessage(message, 'warning');
  }

  /**
   * 显示信息消息
   */
  showInfo(message) {
    this.showMessage(message, 'info');
  }

  /**
   * 更新系统信息 - 简化版本
   */
  async updateSystemInfo() {
    try {
      const systemStatus = document.getElementById('systemStatus');
      if (systemStatus) {
        // 简单的插件计数显示
        let pluginCount = 4; // ConfigProvider, TemplateValidator, TrussLayout, WallLayout

        // 尝试从插件管理器获取准确计数
        if (this.pluginManager && typeof this.pluginManager.getPluginManagerStatus === 'function') {
          try {
            const status = this.pluginManager.getPluginManagerStatus();
            pluginCount = status.registeredCount || 4;
          } catch (e) {
            console.warn('获取插件状态失败，使用默认值:', e);
          }
        }

        systemStatus.innerHTML = `✅ 系统就绪 (${pluginCount}个插件)`;
        systemStatus.className = 'status-value status-ready';
      }

    } catch (error) {
      console.error('更新系统信息失败:', error);

      const systemStatus = document.getElementById('systemStatus');
      if (systemStatus) {
        systemStatus.innerHTML = '✅ 系统就绪';
        systemStatus.className = 'status-value status-ready';
      }
    }
  }

  /**
   * 处理窗口大小变化
   */
  handleResize() {
    const container = document.getElementById('visualizationContainer');
    if (!container || !this.camera || !this.renderer) return;

    const aspect = container.clientWidth / container.clientHeight;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(container.clientWidth, container.clientHeight);
  }

  /**
   * 渲染循环
   */
  animate() {
    requestAnimationFrame(() => this.animate());

    if (this.controls) {
      this.controls.update();
    }

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * 获取UI状态
   */
  getStatus() {
    return {
      currentStructure: this.currentStructure ? {
        nodeCount: this.currentStructure.nodes.length,
        memberCount: this.currentStructure.members.length,
        structureType: this.currentStructure.metadata?.structureType
      } : null,
      threeJS: {
        scene: !!this.scene,
        camera: !!this.camera,
        renderer: !!this.renderer,
        controls: !!this.controls
      }
    };
  }

  /**
   * 销毁UI管理器
   */
  destroy() {
    // 清除可视化
    this.clearVisualization();

    // 销毁Three.js资源
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }

    // 移除事件监听器
    window.removeEventListener('resize', this.handleResize);

    // 清除UI元素
    if (this.loadingElement && this.loadingElement.parentNode) {
      this.loadingElement.parentNode.removeChild(this.loadingElement);
    }

    const messageContainer = document.getElementById('messageContainer');
    if (messageContainer && messageContainer.parentNode) {
      messageContainer.parentNode.removeChild(messageContainer);
    }

    console.log('✅ UI管理器已销毁');
  }
}