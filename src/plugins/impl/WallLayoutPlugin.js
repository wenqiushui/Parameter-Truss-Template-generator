/**
 * 墙体布局插件实现
 * 专门处理墙体结构布局生成的插件
 */

import { LayoutPlugin } from '../LayoutPlugin.js';
import { WallLayoutAlgorithm } from '../../algorithms/WallLayoutAlgorithm.js';

/**
 * 墙体布局插件
 */
export class WallLayoutPlugin extends LayoutPlugin {
  constructor() {
    super({
      name: 'WallLayoutPlugin',
      version: '2.0.0',
      description: '墙体结构布局生成插件',
      type: 'layout',
      dependencies: ['ConfigProvider', 'TemplateValidator'],
      capabilities: [
        'wall_layout_generation',
        'opening_handling',
        'automatic_stud_spacing',
        'configurable_strategies',
        'parameter_validation',
        'layout_validation',
        'batch_generation',
        'layout_preview'
      ]
    }, WallLayoutAlgorithm);
  }

  /**
   * 初始化插件
   */
  async initialize(context) {
    await super.initialize(context);

    console.log('WallLayoutPlugin initialized with algorithm:', this.algorithm.constructor.name);
  }

  /**
   * 获取支持的墙体类型
   */
  getSupportedWallTypes() {
    if (!this.initialized) {
      throw new Error('WallLayoutPlugin is not initialized');
    }

    return this.algorithm.getSupportedWallTypes();
  }

  /**
   * 生成墙体布局
   */
  async generateWallLayout(params, memberConfigs = null) {
    if (!this.initialized) {
      throw new Error('WallLayoutPlugin is not initialized');
    }

    // 创建墙体模板
    const template = {
      template_id: this.generateTemplateId('wall', 'standard'),
      metadata: {
        name: '标准墙体',
        description: '自动生成的标准墙体模板',
        version: '1.0.0'
      },
      layout_config: {
        structure_type: 'wall'
      },
      layout_params: params,
      member_configs: memberConfigs || {}
    };

    return this.generateLayout(template);
  }

  /**
   * 生成带开孔的墙体布局
   */
  async generateWallLayoutWithOpenings(params, openings, memberConfigs = null) {
    if (!this.initialized) {
      throw new Error('WallLayoutPlugin is not initialized');
    }

    const layoutParams = {
      ...params,
      openings: openings || []
    };

    return this.generateWallLayout(layoutParams, memberConfigs);
  }

  /**
   * 验证墙体参数
   */
  async validateWallParams(params) {
    if (!this.initialized) {
      throw new Error('WallLayoutPlugin is not initialized');
    }

    return this.algorithm.validateWallParams(params);
  }

  /**
   * 验证开孔参数
   */
  validateOpeningParams(opening, wallWidth, wallHeight) {
    const errors = [];

    if (opening.X_start < 0 || opening.X_start + opening.W_open > wallWidth) {
      errors.push('开孔水平位置超出墙体范围');
    }

    if (opening.Z_bottom < 0 || opening.Z_bottom + opening.H_open > wallHeight) {
      errors.push('开孔垂直位置超出墙体范围');
    }

    if (opening.W_open <= 0) {
      errors.push('开孔宽度必须为正数');
    }

    if (opening.H_open <= 0) {
      errors.push('开孔高度必须为正数');
    }

    if (!['door', 'window'].includes(opening.type)) {
      errors.push('开孔类型必须是 door 或 window');
    }

    // 门通常不应有底部间隙
    if (opening.type === 'door' && opening.Z_bottom > 0) {
      errors.push('门通常应从地面开始（Z_bottom = 0）');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 批量生成墙体布局
   */
  async generateWallLayouts(wallConfigs) {
    if (!this.initialized) {
      throw new Error('WallLayoutPlugin is not initialized');
    }

    const templatesAndParams = wallConfigs.map(config => ({
      template: {
        template_id: this.generateTemplateId('wall', config.type || 'standard'),
        metadata: {
          name: `${config.type || '标准'}墙体`,
          description: `自动生成的${config.type || '标准'}墙体模板`,
          version: '1.0.0'
        },
        layout_config: {
          structure_type: 'wall'
        },
        layout_params: config.params,
        member_configs: config.memberConfigs || {}
      },
      params: {}
    }));

    return this.generateLayouts(templatesAndParams);
  }

  /**
   * 预览墙体布局
   */
  async previewWallLayout(params) {
    if (!this.initialized) {
      throw new Error('WallLayoutPlugin is not initialized');
    }

    const template = {
      layout_config: {
        structure_type: 'wall'
      },
      layout_params: params
    };

    const preview = await this.previewLayout(template);

    // 添加墙体特定信息
    const { width, height, studSpacing, openings } = params;

    return {
      ...preview,
      wallDimensions: {
        width,
        height,
        area: width * height,
        aspectRatio: width / height
      },
      openings: {
        count: openings?.length || 0,
        doorCount: openings?.filter(o => o.type === 'door').length || 0,
        windowCount: openings?.filter(o => o.type === 'window').length || 0,
        totalOpeningArea: this.calculateTotalOpeningArea(openings)
      },
      studs: {
        estimatedCount: this.estimateStudCount(width, studSpacing, openings),
        spacing: studSpacing,
        materialLength: height
      }
    };
  }

  /**
   * 计算总开孔面积
   */
  calculateTotalOpeningArea(openings) {
    if (!Array.isArray(openings)) {
      return 0;
    }

    return openings.reduce((total, opening) => {
      return total + (opening.W_open * opening.H_open);
    }, 0);
  }

  /**
   * 估算立柱数量
   */
  estimateStudCount(width, studSpacing, openings) {
    let studCount = Math.ceil(width / studSpacing) + 1; // 包含两端

    // 减少开孔区域的立柱
    if (Array.isArray(openings)) {
      for (const opening of openings) {
        const studsInOpening = Math.ceil(opening.W_open / studSpacing);
        studCount = Math.max(1, studCount - studsInOpening); // 保留至少1根

        // 增加开孔两侧的边柱
        studCount += 2;
      }
    }

    return studCount;
  }

  /**
   * 获取墙体布局估算
   */
  getWallLayoutEstimate(params) {
    const { width, height, studSpacing, openings = [] } = params;

    return {
      dimensions: {
        width,
        height,
        area: width * height,
        aspectRatio: width / height
      },
      studs: {
        estimatedCount: this.estimateStudCount(width, studSpacing, openings),
        spacing: studSpacing,
        materialLength: height,
        totalLength: this.estimateStudCount(width, studSpacing, openings) * height
      },
      tracks: {
        bottomTrack: width,
        topTrack: width,
        totalTrackLength: width * 2
      },
      openings: {
        count: openings.length,
        doorCount: openings.filter(o => o.type === 'door').length,
        windowCount: openings.filter(o => o.type === 'window').length,
        totalOpeningArea: this.calculateTotalOpeningArea(openings),
        headers: openings.map(o => ({ width: o.W_open, type: o.type })),
        sills: openings.filter(o => o.type === 'window').map(o => ({ width: o.W_open })),
        jambStuds: openings.length * 2 // 每个开孔2根边柱
      },
      materialUsage: {
        netArea: width * height - this.calculateTotalOpeningArea(openings),
        openingRatio: this.calculateTotalOpeningArea(openings) / (width * height),
        estimatedMemberCount: this.estimateTotalMemberCount(params)
      }
    };
  }

  /**
   * 估算总杆件数量
   */
  estimateTotalMemberCount(params) {
    const { width, height, studSpacing, openings = [] } = params;

    let memberCount = 2; // 底轨 + 顶轨

    // 立柱
    memberCount += this.estimateStudCount(width, studSpacing, openings);

    // 开孔相关杆件
    openings.forEach(opening => {
      memberCount += 2; // 边柱
      memberCount += 1; // 过梁

      if (opening.type === 'window') {
        memberCount += 1; // 窗台
      }
    });

    return memberCount;
  }

  /**
   * 优化立柱布局
   */
  optimizeStudLayout(params) {
    const { width, studSpacing, openingStudSpacing, openings = [] } = params;

    // 基础立柱位置
    const positions = [0];
    let currentX = studSpacing;

    while (currentX < width) {
      let shouldPlaceStud = true;

      // 检查开孔区域
      for (const opening of openings) {
        const bufferZone = openingStudSpacing;
        if (currentX >= opening.X_start - bufferZone &&
            currentX <= opening.X_start + opening.W_open + bufferZone) {
          shouldPlaceStud = false;
          break;
        }
      }

      if (shouldPlaceStud) {
        positions.push(currentX);
      }

      currentX += studSpacing;
    }

    if (positions[positions.length - 1] < width - 10) {
      positions.push(width);
    }

    return positions.filter((x, index) => positions.indexOf(x) === index);
  }

  /**
   * 生成模板ID
   */
  generateTemplateId(structureType, algorithmType) {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${structureType}_${algorithmType}_${timestamp}_${random}`;
  }

  /**
   * 获取插件详细状态
   */
  getDetailedStatus() {
    const baseStatus = this.getStatus();

    return {
      ...baseStatus,
      supportedWallTypes: this.initialized ? this.getSupportedWallTypes() : [],
      algorithmCapabilities: this.initialized ? this.getAlgorithmCapabilities() : []
    };
  }
}