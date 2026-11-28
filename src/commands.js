import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

const TYPE_CHOICES = [
  { name: 'Buy (Mua hàng)', value: 'buy' },
  { name: 'Support (Hỗ trợ)', value: 'support' },
];

export function buildCommandDefinitions() {
  const ticketSetup = new SlashCommandBuilder()
    .setName('ticket-setup')
    .setDescription('Tự tạo Category, kênh Log riêng và phân quyền role tách biệt cho Buy & Support')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addRoleOption((opt) =>
      opt
        .setName('buy_role')
        .setDescription('Role xem/xử lý ticket Buy (bỏ trống = tự tạo "Buy Staff")'),
    )
    .addRoleOption((opt) =>
      opt
        .setName('support_role')
        .setDescription('Role xem/xử lý ticket Support (bỏ trống = tự tạo "Support Staff")'),
    )
    .addBooleanOption((opt) =>
      opt
        .setName('buy_admin_only')
        .setDescription('Bật True nếu CHỈ Admin được thấy ticket Buy (ẩn với mọi role khác)'),
    );

  const ticketPanel = new SlashCommandBuilder()
    .setName('ticket-panel')
    .setDescription('Gửi bảng chọn mở ticket (Buy & Support) vào kênh')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('Kênh muốn gửi panel (bỏ trống = kênh hiện tại)')
        .addChannelTypes(ChannelType.GuildText),
    );

  const ticketConfig = new SlashCommandBuilder()
    .setName('ticket-config')
    .setDescription('Xem hoặc cài role riêng, kênh Log riêng và Category cho Buy / Support')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addRoleOption((opt) =>
      opt.setName('buy_role').setDescription('Role riêng được xem/xử lý ticket Buy (Bán hàng)'),
    )
    .addRoleOption((opt) =>
      opt.setName('support_role').setDescription('Role riêng được xem/xử lý ticket Support (Hướng dẫn)'),
    )
    .addBooleanOption((opt) =>
      opt
        .setName('buy_admin_only')
        .setDescription('True = CHỈ Admin thấy ticket Buy, ẩn hoàn toàn với role Staff/Hướng dẫn'),
    )
    .addChannelOption((opt) =>
      opt
        .setName('buy_log_channel')
        .setDescription('Kênh lưu transcript riêng cho ticket Buy')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('support_log_channel')
        .setDescription('Kênh lưu transcript riêng cho ticket Support')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('buy_category')
        .setDescription('Category chứa các kênh ticket Buy')
        .addChannelTypes(ChannelType.GuildCategory),
    )
    .addChannelOption((opt) =>
      opt
        .setName('support_category')
        .setDescription('Category chứa các kênh ticket Support')
        .addChannelTypes(ChannelType.GuildCategory),
    )
    .addIntegerOption((opt) =>
      opt
        .setName('max_open')
        .setDescription('Số ticket tối đa 1 người được mở cùng lúc cho mỗi loại (1-5)')
        .setMinValue(1)
        .setMaxValue(5),
    );

  const ticketEditWelcome = new SlashCommandBuilder()
    .setName('ticket-edit-welcome')
    .setDescription('Chỉnh nội dung hướng dẫn tự động gửi khi mở ticket Buy hoặc Support')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((opt) =>
      opt
        .setName('type')
        .setDescription('Loại ticket muốn chỉnh hướng dẫn')
        .setRequired(true)
        .addChoices(...TYPE_CHOICES),
    );

  const ticketEditForm = new SlashCommandBuilder()
    .setName('ticket-edit-form')
    .setDescription('Bật/tắt và chỉnh các câu hỏi trong Form của ticket Buy hoặc Support')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((opt) =>
      opt
        .setName('type')
        .setDescription('Loại ticket muốn chỉnh form')
        .setRequired(true)
        .addChoices(...TYPE_CHOICES),
    );

  const ticketEditPanel = new SlashCommandBuilder()
    .setName('ticket-edit-panel')
    .setDescription('Chỉnh tiêu đề, mô tả và ảnh của bảng chọn mở ticket (Panel)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

  const ticketAdd = new SlashCommandBuilder()
    .setName('ticket-add')
    .setDescription('Thêm thành viên vào kênh ticket hiện tại')
    .addUserOption((opt) =>
      opt.setName('user').setDescription('Thành viên muốn thêm').setRequired(true),
    );

  const ticketRemove = new SlashCommandBuilder()
    .setName('ticket-remove')
    .setDescription('Gỡ thành viên khỏi kênh ticket hiện tại')
    .addUserOption((opt) =>
      opt.setName('user').setDescription('Thành viên muốn gỡ').setRequired(true),
    );

  return [
    ticketSetup,
    ticketPanel,
    ticketConfig,
    ticketEditWelcome,
    ticketEditForm,
    ticketEditPanel,
    ticketAdd,
    ticketRemove,
  ].map((cmd) => cmd.toJSON());
}
