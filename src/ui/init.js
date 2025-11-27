import { init, initializeDefaultCategories, initStructure, updateHeightInputs, updateTrussModel, resetView, clearScene, exportModel, updateCategoryList, exportConfig, importConfig, generateStructureFromEditPanel, rebuildModel, initializeMemberParams, getState } from '../controllers/structureController.js';
import { getTrussData } from '../layout/truss.js';
import { getWallData } from '../layout/wall.js';

export function bootstrap() {
  // 全局DOM初始化
  const controls = {
    editStructureType: document.getElementById('editStructureType'),
    editTrussType: document.getElementById('editTrussType'),
    editSpan: document.getElementById('editSpan'),
    editHeight1: document.getElementById('editHeight1'),
    editHeight2: document.getElementById('editHeight2'),
    editNumPanels: document.getElementById('editNumPanels'),
    editWallWidth: document.getElementById('editWallWidth'),
    editWallHeight: document.getElementById('editWallHeight'),
    editStudSpacing: document.getElementById('editStudSpacing'),
    editOpeningStudSpacing: document.getElementById('editOpeningStudSpacing'),
    editOpeningsJson: document.getElementById('editOpeningsJson'),
    editUpdateModel: document.getElementById('editUpdateModel'),
    editGenerateStructure: document.getElementById('editGenerateStructure'),
        editResetView: document.getElementById('editResetView'),
    editClearScene: document.getElementById('editClearScene'),
    editExportModel: document.getElementById('exportModel'), // 更新为新的导出按钮
    exportFileName: document.getElementById('exportFileName'),
    exportFormat: document.getElementById('exportFormat'),
  };

  // 事件监听器绑定
  Object.keys(controls).forEach(key => {
    const element = controls[key];
    if (element) {
      // 为按钮绑定点击事件
      if (key.includes('Update') || key.includes('Generate') || key.includes('Reset') || key.includes('Clear') || key.includes('Export')) {
        element.addEventListener('click', function() {
          handleButtonClick(key);
        });
      } else if (key === 'editTrussType') {
        // 为桁架类型选择绑定变化事件
        element.addEventListener('change', function() {
          updateHeightInputs(this.value);
        });
      } else if (key === 'editStructureType') {
        // 为结构类型选择绑定变化事件
        element.addEventListener('change', function() {
          handleStructureTypeChange(this.value);
        });
      } else {
        // 为其他输入框绑定输入事件
        element.addEventListener(key.startsWith('edit') ? 'input' : 'change', function() {
          // 不需要特殊处理，让输入框正常工作
        });
      }
    }
  });

  const editExportConfigEl = document.getElementById('editExportConfig');
  if (editExportConfigEl) {
    editExportConfigEl.addEventListener('click', function() {
      exportConfig('edit');
    });
  }

  const editConfigFileInputEl = document.getElementById('editConfigFileInput');
  if (editConfigFileInputEl) {
    editConfigFileInputEl.addEventListener('change', function(e) {
      if (e.target.files.length > 0) importConfig(e.target.files[0], 'edit');
    });
  }

  // 生成任务模板文件输入处理
  const generateTemplateFileInputEl = document.getElementById('generateTemplateFileInput');
  if (generateTemplateFileInputEl) {
    generateTemplateFileInputEl.addEventListener('change', function(e) {
      if (e.target.files.length > 0) importConfig(e.target.files[0], 'generate');
    });
  }

  // 生成任务按钮绑定
  const generateButtons = {
    generateModel: document.getElementById('generateModel'),
    generateResetView: document.getElementById('generateResetView'),
    generateClearScene: document.getElementById('generateClearScene'),
    generateExport: document.getElementById('generateExport'),
    generateExportFileName: document.getElementById('generateExportFileName'),
    generateExportFormat: document.getElementById('generateExportFormat')
  };

  Object.keys(generateButtons).forEach(key => {
    const element = generateButtons[key];
    if (element) {
      element.addEventListener('click', function() {
        handleGenerateButtonClick(key);
      });
    }
  });

  // 按钮点击处理函数
  async function handleButtonClick(key) {
    switch (key) {
      case 'editUpdateModel':
        await updateTrussModel();
        break;
      case 'editGenerateStructure':
        generateStructureFromEditPanel();
        break;
      case 'editResetView':
        resetView();
        break;
      case 'editClearScene':
        clearScene();
        break;
      case 'editExportModel':
        handleExportFromEditPanel();
        break;
      default:
        console.log(`未处理的按钮点击: ${key}`);
    }
  }

  // 处理结构类型变化
  async function handleStructureTypeChange(structureType) {
    console.log(`处理结构类型变化到: ${structureType}`);
    
    // 切换参数面板
    const trussParamsGroup = document.getElementById('editTrussParamsGroup');
    const wallParamsGroup = document.getElementById('editWallParamsGroup');
    
    if (trussParamsGroup && wallParamsGroup) {
      if (structureType === 'truss') {
        trussParamsGroup.style.display = 'block';
        wallParamsGroup.style.display = 'none';
      } else if (structureType === 'wall') {
        trussParamsGroup.style.display = 'none';
        wallParamsGroup.style.display = 'block';
      }
      console.log('参数面板切换完成');
    } else {
      console.error('找不到参数面板元素');
    }
    
    // 清除当前结构
    clearScene();
    
    // 初始化类别配置
    await initializeDefaultCategories('edit');
    
    // 重置视图
    resetView();
    
    console.log('结构类型变化处理完成');
  }

  // 处理编辑任务面板的导出
  function handleExportFromEditPanel() {
    const fileName = document.getElementById('exportFileName')?.value || 'structure_model';
    const format = document.getElementById('exportFormat')?.value || 'json';

    import('../utils/exportUtils.js').then(module => {
      module.exportModel(fileName, format, false);
    }).catch(error => {
      console.error('加载导出工具失败:', error);
      alert('导出功能暂时不可用');
    });
  }

  // 生成任务按钮点击处理函数
  function handleGenerateButtonClick(key) {
    switch (key) {
      case 'generateModel':
        generateStructureFromGeneratePanel();
        break;
      case 'generateResetView':
        resetView();
        break;
      case 'generateClearScene':
        clearScene();
        break;
      case 'generateExport':
        handleExportFromGeneratePanel();
        break;
      default:
        console.log(`未处理的生成任务按钮点击: ${key}`);
    }
  }

  // 处理生成任务面板的导出
  function handleExportFromGeneratePanel() {
    const fileName = document.getElementById('generateExportFileName')?.value || 'structure_model';
    const format = document.getElementById('generateExportFormat')?.value || 'json';

    import('../utils/exportUtils.js').then(module => {
      module.exportModel(fileName, format, true);
    }).catch(error => {
      console.error('加载导出工具失败:', error);
      alert('导出功能暂时不可用');
    });
  }

  // 从生成任务面板生成结构的函数
  function generateStructureFromGeneratePanel() {
    // 获取当前选择的模板或使用面板参数
    let editParams;

    if (window.currentTemplate) {
      // 如果有模板，优先使用模板的layout_params参数
      const template = window.currentTemplate;
      const structureType = template.structureType || template.type || template.layout_config?.structure_type || 'truss';

      console.log('使用模板生成结构:', template);
      console.log('模板结构类型:', structureType);
      console.log('模板布局配置:', template.layout_config);
      console.log('模板布局参数:', template.layout_params);
      console.log('模板杆件配置:', template.member_configs);

      // 从模板参数中获取数值，如果模板中没有则从界面获取
      // 支持多种模板格式：新版本(member_configs)、旧版本(categories)
      const templateMemberConfigs = template.member_configs || template.categories || {};

      // 转换旧格式的categories为新格式的member_configs
      const convertedMemberConfigs = {};
      if (template.categories && Object.keys(template.categories).length > 0) {
        console.log('检测到旧格式categories，正在转换为新格式member_configs...');
        Object.keys(template.categories).forEach(memberType => {
          const categoryConfig = template.categories[memberType];

          // 创建连接规则配置，包含所有必要的连接参数
          const connectionRuleConfig = {
            alignment: categoryConfig.alignment,
            start_anchor: categoryConfig.piercePointKey,
            end_anchor: categoryConfig.piercePointKey,
            rotation_deg: categoryConfig.rotationDeg
          };

          convertedMemberConfigs[memberType] = {
            profile_override: categoryConfig.profile || categoryConfig,
            material_override: categoryConfig.material,
            connection_rule_override: connectionRuleConfig
          };
        });
        console.log('转换后的member_configs:', convertedMemberConfigs);
      }

      // 正确提取桁架类型，支持多种格式
      const extractedTrussType = template.layout_config?.type ||
                                template.trussType ||
                                template.type ||
                                template.parameters?.trussType ||
                                'warren';

      console.log('提取的桁架类型:', extractedTrussType);

      editParams = {
        structureType: structureType,
        trussType: extractedTrussType,
        // 优先使用界面输入值，如果界面为空才使用模板的layout_params
        span: parseFloat(document.getElementById('generateSpan')?.value) || template.layout_params?.span || 7000,
        height1: parseFloat(document.getElementById('generateHeight1')?.value) || template.layout_params?.height1 || 1000,
        height2: parseFloat(document.getElementById('generateHeight2')?.value) || template.layout_params?.height2 || 1000,
        numPanels: parseInt(document.getElementById('generateNumPanels')?.value) || template.layout_params?.numPanels || 12,
        wallWidth: parseFloat(document.getElementById('generateWallWidth')?.value) || template.layout_params?.width || template.layout_params?.wallWidth || 6000,
        wallHeight: parseFloat(document.getElementById('generateWallHeight')?.value) || template.layout_params?.height || template.layout_params?.wallHeight || 3000,
        studSpacing: parseFloat(document.getElementById('generateStudSpacing')?.value) || template.layout_params?.studSpacing || 406,
        openingStudSpacing: parseFloat(document.getElementById('generateOpeningStudSpacing')?.value) || template.layout_params?.openingStudSpacing || 203,
        openings: JSON.parse(document.getElementById('generateOpeningsJson')?.value || '[]') || template.layout_params?.openings || [],
        // 使用转换后的杆件配置，优先使用新格式，如果没有则使用转换后的格式
        member_configs: Object.keys(templateMemberConfigs).length > 0 ? templateMemberConfigs : convertedMemberConfigs
      };

      console.log('模板杆件配置解析结果:', {
        原始member_configs: template.member_configs,
        原始categories: template.categories,
        转换后member_configs: convertedMemberConfigs,
        最终member_configs: editParams.member_configs
      });

      console.log('最终生成参数:', {
        structureType: editParams.structureType,
        trussType: editParams.trussType,
        span: editParams.span,
        height1: editParams.height1,
        height2: editParams.height2,
        numPanels: editParams.numPanels,
        member_configs_count: Object.keys(editParams.member_configs || {}).length,
        member_configs_keys: Object.keys(editParams.member_configs || {}),
        member_configs: editParams.member_configs
      });
    } else {
      // 如果没有模板，直接使用面板参数
      editParams = {
        structureType: 'truss', // 默认桁架类型
        trussType: 'warren',
        span: parseFloat(document.getElementById('generateSpan')?.value) || 7000,
        height1: parseFloat(document.getElementById('generateHeight1')?.value) || 1000,
        height2: parseFloat(document.getElementById('generateHeight2')?.value) || 1000,
        numPanels: parseInt(document.getElementById('generateNumPanels')?.value) || 12,
        wallWidth: parseFloat(document.getElementById('generateWallWidth')?.value) || 6000,
        wallHeight: parseFloat(document.getElementById('generateWallHeight')?.value) || 3000,
        studSpacing: parseFloat(document.getElementById('generateStudSpacing')?.value) || 406,
        openingStudSpacing: parseFloat(document.getElementById('generateOpeningStudSpacing')?.value) || 203,
        openings: JSON.parse(document.getElementById('generateOpeningsJson')?.value || '[]'),
        // 默认空杆件配置
        member_configs: {}
      };
    }

    // 复用编辑任务的生成函数，传入从面板获取的参数
    // 先临时设置编辑面板的值为生成任务的值
    const editStructureTypeEl = document.getElementById('editStructureType');
    const editTrussTypeEl = document.getElementById('editTrussType');
    const editSpanEl = document.getElementById('editSpan');
    const editHeight1El = document.getElementById('editHeight1');
    const editHeight2El = document.getElementById('editHeight2');
    const editNumPanelsEl = document.getElementById('editNumPanels');
    const editWallWidthEl = document.getElementById('editWallWidth');
    const editWallHeightEl = document.getElementById('editWallHeight');
    const editStudSpacingEl = document.getElementById('editStudSpacing');
    const editOpeningStudSpacingEl = document.getElementById('editOpeningStudSpacing');
    const editOpeningsJsonEl = document.getElementById('editOpeningsJson');

    // 临时设置编辑面板的值为生成任务的值
    if (editStructureTypeEl) editStructureTypeEl.value = editParams.structureType;
    if (editTrussTypeEl) editTrussTypeEl.value = editParams.trussType;
    if (editSpanEl) editSpanEl.value = editParams.span;
    if (editHeight1El) editHeight1El.value = editParams.height1;
    if (editHeight2El) editHeight2El.value = editParams.height2;
    if (editNumPanelsEl) editNumPanelsEl.value = editParams.numPanels;
    if (editWallWidthEl) editWallWidthEl.value = editParams.wallWidth;
    if (editWallHeightEl) editWallHeightEl.value = editParams.wallHeight;
    if (editStudSpacingEl) editStudSpacingEl.value = editParams.studSpacing;
    if (editOpeningStudSpacingEl) editOpeningStudSpacingEl.value = editParams.openingStudSpacing;
    if (editOpeningsJsonEl) editOpeningsJsonEl.value = JSON.stringify(editParams.openings);

    // 复用编辑任务的生成函数，传递模板的杆件配置
    const overrideParams = {
      member_configs: editParams.member_configs
    };
    generateStructureFromEditPanel(overrideParams);
  }

  // 初始化应用
  initializeApp();
}

async function initializeApp() {
  try {
    console.log('开始初始化应用...');

    // 初始化Three.js场景
    init('edit');

    // 初始化结构系统（包含插件管理器）
    await initStructure();

    // 初始化配置系统
    await initializeDefaultCategories('edit');

    // 根据默认桁架类型更新高度输入框
    const editTrussTypeEl = document.getElementById('editTrussType');
    if (editTrussTypeEl) {
      updateHeightInputs(editTrussTypeEl.value);
    }

    // 生成默认桁架结构以填充预览窗口
    try {
      console.log('生成默认桁架结构...');
      await updateTrussModel();
      console.log('默认桁架结构生成完成');
    } catch (error) {
      console.error('生成默认结构失败:', error);
    }

    // 更新系统状态
    const systemStatusEl = document.getElementById('systemStatus');
    if (systemStatusEl) {
      systemStatusEl.innerHTML = '✅ 系统就绪 (插件管理器已启用)';
      systemStatusEl.className = 'status-value status-ready';
    }

    console.log('应用初始化完成');
    
    // 添加测试按钮到控制台，方便调试
    window.testPluginGeneration = async function() {
      try {
        console.log('🧪 测试插件生成功能...');
        await updateTrussModel();
        console.log('✅ 插件生成测试完成');
      } catch (error) {
        console.error('❌ 插件生成测试失败:', error);
      }
    };
    
    console.log('💡 调试提示: 在控制台运行 testPluginGeneration() 测试插件生成功能');
  } catch (error) {
    console.error('应用初始化失败:', error);
    
    // 显示错误状态
    const systemStatusEl = document.getElementById('systemStatus');
    if (systemStatusEl) {
      systemStatusEl.innerHTML = '❌ 系统初始化失败';
      systemStatusEl.className = 'status-value status-error';
    }
  }
}

// DOM加载完成后自动初始化
document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM加载完成，开始bootstrap...');
  bootstrap();
});

