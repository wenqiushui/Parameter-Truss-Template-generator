/**
 * 基础插件类
 * 定义插件系统的基本接口和通用功能
 */

/**
 * 插件基础接口
 */
export class IPlugin {
  constructor() {
    if (this.constructor === IPlugin) {
      throw new Error('IPlugin is an abstract class and cannot be instantiated directly');
    }
  }

  /**
   * 获取插件元数据
   * @returns {Object} 插件元数据
   */
  getMetadata() {
    throw new Error('IPlugin.getMetadata() must be implemented');
  }

  /**
   * 初始化插件
   * @param {Object} context - 插件上下文
   * @returns {Promise<void>}
   */
  async initialize(context) {
    throw new Error('IPlugin.initialize() must be implemented');
  }

  /**
   * 检查插件是否已初始化
   * @returns {boolean} 是否已初始化
   */
  isInitialized() {
    throw new Error('IPlugin.isInitialized() must be implemented');
  }

  /**
   * 销毁插件
   * @returns {Promise<void>}
   */
  async destroy() {
    throw new Error('IPlugin.destroy() must be implemented');
  }
}

/**
 * 基础插件实现
 */
export class BasePlugin extends IPlugin {
  constructor(metadata) {
    super();
    this.metadata = {
      name: '',
      version: '1.0.0',
      description: '',
      author: '',
      type: 'unknown',
      dependencies: [],
      capabilities: [],
      ...metadata
    };
    this.context = null;
    this.initialized = false;
  }

  /**
   * 获取插件元数据
   */
  getMetadata() {
    return { ...this.metadata };
  }

  /**
   * 初始化插件
   */
  async initialize(context) {
    if (this.initialized) {
      console.warn(`Plugin ${this.metadata.name} is already initialized`);
      return;
    }

    // 检查依赖
    await this.checkDependencies(context);

    this.context = context;
    this.initialized = true;

    console.log(`Plugin ${this.metadata.name} initialized successfully`);
  }

  /**
   * 检查依赖
   */
  async checkDependencies(context) {
    for (const dependency of this.metadata.dependencies) {
      if (!context.hasPlugin(dependency)) {
        throw new Error(`Plugin ${this.metadata.name} requires dependency: ${dependency}`);
      }
    }
  }

  /**
   * 检查插件是否已初始化
   */
  isInitialized() {
    return this.initialized;
  }

  /**
   * 销毁插件
   */
  async destroy() {
    if (!this.initialized) {
      return;
    }

    // 清理资源
    this.context = null;
    this.initialized = false;

    console.log(`Plugin ${this.metadata.name} destroyed`);
  }

  /**
   * 获取插件上下文
   */
  getContext() {
    if (!this.initialized) {
      throw new Error(`Plugin ${this.metadata.name} is not initialized`);
    }
    return this.context;
  }

  /**
   * 验证插件配置
   */
  validateConfig(config) {
    // 默认实现，子类可以重写
    return { valid: true, errors: [] };
  }

  /**
   * 获取插件状态
   */
  getStatus() {
    return {
      initialized: this.initialized,
      metadata: this.metadata,
      hasContext: this.context !== null
    };
  }
}